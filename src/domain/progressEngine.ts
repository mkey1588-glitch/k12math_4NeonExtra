import type {
  BuilderSubmissionSnapshot,
  ChallengeEvidenceInput,
  ChallengeEvidenceRecord,
  ChallengeOutcomeKind,
  ChallengeVariantKind,
  ConceptProgress,
  DurableItemEvidence,
  ExplanationLens,
  GameProgressState,
  MissionAttemptEvidence,
  MissionSubmissionSnapshot,
  ProfileMode,
  ProgressProvenance,
} from '../types/curriculum';

export const LEGACY_STORAGE_KEY_V1 = 'lumina_k12_math_progress_v1';
export const LEARNER_STORAGE_KEY_V2 = 'lumina_k12_math_progress_v2';
export const DEMO_STORAGE_KEY_V2 = 'lumina_k12_math_demo_profile_v2';
export const ACTIVE_PROFILE_KEY = 'lumina_k12_active_profile_v2';

/** Deterministic item key: profile::concept::variant::builder */
export function makeBuilderItemKey(
  profileMode: ProfileMode,
  conceptId: string,
  variantKind: ChallengeVariantKind
): string {
  return `${profileMode}::${conceptId}::${variantKind}::builder`;
}

/** Deterministic item key: profile::concept::variant::mission::questionId */
export function makeMissionItemKey(
  profileMode: ProfileMode,
  conceptId: string,
  variantKind: ChallengeVariantKind,
  questionId: string
): string {
  return `${profileMode}::${conceptId}::${variantKind}::mission::${questionId}`;
}

export function getDurableBuilderEvidence(
  progress: Pick<GameProgressState, 'profileMode' | 'concepts'>,
  conceptId: string,
  variantKind: ChallengeVariantKind
): DurableItemEvidence | undefined {
  const key = makeBuilderItemKey(progress.profileMode, conceptId, variantKind);
  return progress.concepts[conceptId]?.itemEvidence?.[key];
}

export function getDurableMissionEvidence(
  progress: Pick<GameProgressState, 'profileMode' | 'concepts'>,
  conceptId: string,
  variantKind: ChallengeVariantKind,
  questionId: string
): DurableItemEvidence | undefined {
  const key = makeMissionItemKey(progress.profileMode, conceptId, variantKind, questionId);
  return progress.concepts[conceptId]?.itemEvidence?.[key];
}

export interface VariantItemHistorySummary {
  variantKind: ChallengeVariantKind;
  builderHintExposed: boolean;
  builderWrongSubmissions: number;
  builderFirstSubmission: BuilderSubmissionSnapshot | null;
  missionHintIds: string[];
  missionWrongIds: string[];
  hasAnyAssistance: boolean;
}

/** Summarize durable per-item assistance recorded for a specific profile, concept, and challenge variant. */
export function summarizeVariantItemHistory(
  progress: Pick<GameProgressState, 'profileMode' | 'concepts'>,
  conceptId: string,
  variantKind: ChallengeVariantKind
): VariantItemHistorySummary {
  const entry = progress.concepts[conceptId];
  const ledger = entry?.itemEvidence ?? {};
  const builderItem = ledger[makeBuilderItemKey(progress.profileMode, conceptId, variantKind)];
  const missionPrefix = `${progress.profileMode}::${conceptId}::${variantKind}::mission::`;

  const missionHintIds: string[] = [];
  const missionWrongIds: string[] = [];

  for (const [key, item] of Object.entries(ledger)) {
    if (!key.startsWith(missionPrefix) || item.itemKind !== 'mission') continue;
    if (item.hintExposed) missionHintIds.push(item.itemId);
    if (item.wrongSubmissions > 0 || (item.firstMissionSubmission && !item.firstMissionSubmission.correct)) {
      missionWrongIds.push(item.itemId);
    }
  }

  const builderHintExposed = Boolean(builderItem?.hintExposed);
  const builderWrongSubmissions = builderItem?.wrongSubmissions ?? 0;
  const builderFirstSubmission = builderItem?.firstBuilderSubmission ?? null;
  const hasAnyAssistance =
    builderHintExposed ||
    builderWrongSubmissions > 0 ||
    missionHintIds.length > 0 ||
    missionWrongIds.length > 0;

  return {
    variantKind,
    builderHintExposed,
    builderWrongSubmissions,
    builderFirstSubmission,
    missionHintIds,
    missionWrongIds,
    hasAnyAssistance,
  };
}

/** Documented scoring and reward constants */
export const MASTERY_REWARDS = {
  BUILDER_SCORE: 150,
  ASSISTED_BUILDER_SCORE: 75,
  MISSION_BASE_SCORE: 100,
  ASSISTED_MISSION_SCORE: 50,
  STREAK_BONUS_STEP: 25,
  /** Clean unaided maximum: 150 (builder, s1) + 150 (m1, s2) + 175 (m2, s3) + 200 (m3, s4) = 675 */
  MAX_CHALLENGE_SCORE: 675,
  /** One-time bonus on first earning assessedStars >= 1 */
  FIRST_MASTERY_BONUS_XP: 30,
  /** One-time bonus strictly for clean 4/4 unaided Independent Full Mastery (zero hints, zero builder corrections) */
  INDEPENDENT_FULL_MASTERY_BONUS_XP: 45,
  /** Per assessed star tier (1★ = 30, 2★ = 60, 3★ = 90) */
  STAR_TIER_XP: 30,
  /** Mastery score XP rate strictly applied to independent score (round(675 * 0.2) = 135) */
  SCORE_XP_RATE: 0.2,
  /** Documented maximum Mastery XP per concept: 30 + 45 + 90 + 135 = 300 */
  MAX_CONCEPT_MASTERY_XP: 300,
  /** One-time practice reward for partial (1/4) or assisted practice runs */
  PARTIAL_PRACTICE_XP: 15,
  ASSISTED_PRACTICE_XP: 15,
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
    hasIndependentFullMastery: false,
    bestScore: 0,
    bestIndependentScore: 0,
    attempts: 0,
    assessedAttempts: 0,
    practiceCompletions: 0,
    assistedAttempts: 0,
    primaryExposedWithHelp: false,
    firstMasteryBonusClaimed: false,
    independentFullMasteryBonusClaimed: false,
    practiceRewardClaimed: false,
    assistedPracticeRewardClaimed: false,
    highestRewardedStars: 0,
    highestRewardedScore: 0,
    itemEvidence: {},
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
    variantKind: 'primary',
    variantLabel: 'Standard Challenge',
    builderStatus: 'correct',
    builderHintUsed: false,
    builderWrongSubmissions: 0,
    builderIndependent: true,
    builderAssisted: false,
    builderFirstSubmission: {
      values: { count: 8 },
      passed: true,
      feedbackStatus: 'correct',
      hintExposedBeforeSubmission: false,
    },
    missionCorrectCount: 3,
    missionTotalCount: 3,
    missionHintsUsedCount: 0,
    independentMissionCorrectCount: 3,
    assistedMissionCorrectCount: 0,
    missionEvidence: [],
    independentCorrectCount: 4,
    assistedCorrectCount: 0,
    totalCorrect: 4,
    totalItems: 4,
    wasAssisted: false,
    score: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    independentScore: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    assistedScore: 0,
    assessedStars: 3,
    outcome: 'independent_full_mastery',
    masteryXpAwarded: MASTERY_REWARDS.MAX_CONCEPT_MASTERY_XP,
    practiceXpAwarded: 0,
    firstMasteryBonusAwarded: true,
    independentFullMasteryBonusAwarded: true,
    explanationSummary: 'Independent Full Mastery verified on all 4 items with zero hints.',
    remainingRequirements: 'All mastery evidence complete for this topic.',
    completedAt: 1796000000000,
  };

  const countingProg: ConceptProgress = {
    completedLenses: ['concrete', 'visual', 'formal'],
    explored3D: true,
    explored2D: true,
    stars: 3,
    assessedStars: 3,
    hasIndependentFullMastery: true,
    bestScore: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    bestIndependentScore: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    attempts: 1,
    assessedAttempts: 1,
    practiceCompletions: 0,
    assistedAttempts: 0,
    firstMasteryBonusClaimed: true,
    independentFullMasteryBonusClaimed: true,
    practiceRewardClaimed: false,
    assistedPracticeRewardClaimed: false,
    highestRewardedStars: 3,
    highestRewardedScore: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    provenance: 'verified_item_evidence',
    itemEvidence: {
      [makeBuilderItemKey('demo', 'k-counting-subitizing', 'primary')]: {
        itemKey: makeBuilderItemKey('demo', 'k-counting-subitizing', 'primary'),
        profileMode: 'demo',
        conceptId: 'k-counting-subitizing',
        variantKind: 'primary',
        itemKind: 'builder',
        itemId: 'builder',
        hintExposed: false,
        wrongSubmissions: 0,
        firstBuilderSubmission: countingEvidence.builderFirstSubmission,
        updatedAt: 1796000000000,
      },
    },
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

export interface EvaluatedChallengeOutcome {
  builderIndependent: boolean;
  builderAssisted: boolean;
  independentMissionCorrectCount: number;
  assistedMissionCorrectCount: number;
  independentCorrectCount: number;
  assistedCorrectCount: number;
  totalCorrect: number;
  totalItems: number;
  wasAssisted: boolean;
  assessedStars: number;
  outcome: ChallengeOutcomeKind;
  explanationSummary: string;
  remainingRequirements: string;
}

/**
 * Evaluate assessed mastery strictly from independent vs. assisted mathematical evidence.
 *
 * Rules:
 * - Zero score or zero correct answers -> 0 stars, `no_evidence`, 0 Mastery XP, 0 Practice XP.
 * - Independent Full Mastery (3★ + Independent Bonus) requires ALL 4 items solved unaided:
 *   builder solved on first try with zero hint exposure + all 3 missions answered correctly without hints.
 * - Assisted items (hint exposed OR builder solved after prior incorrect submission) count as
 *   assisted practice, never as independent full mastery.
 * - Assessed stars 1★ and 2★ require >= 2 and >= 3 INDEPENDENTLY correct items respectively.
 *   If assistance was used anywhere in the run, stars are strictly capped at 2★ (`assisted_mastery`
 *   when independentItems >= 2, or `assisted_practice` with 0★ when independentItems < 2).
 */
export function evaluateAssessedStars(input: {
  builderStatus: ChallengeEvidenceInput['builderStatus'];
  builderHintUsed?: boolean;
  builderWrongSubmissions?: number;
  missionCorrectCount: number;
  missionTotalCount: number;
  missionHintsUsedCount?: number;
  missionPreviouslyWrongCount?: number;
  independentMissionCorrectCount?: number;
  score: number;
  priorStandardItemAssisted?: boolean;
}): EvaluatedChallengeOutcome {
  const missionTotal = Math.max(1, Math.round(input.missionTotalCount));
  const missionCorrect = Math.max(0, Math.min(missionTotal, Math.round(input.missionCorrectCount)));
  const builderHintUsed = Boolean(input.builderHintUsed);
  const builderWrongSubmissions = Math.max(0, Math.round(input.builderWrongSubmissions ?? 0));
  const missionHintsUsed = Math.max(0, Math.min(missionTotal, Math.round(input.missionHintsUsedCount ?? 0)));
  const missionPreviouslyWrong = Math.max(
    0,
    Math.min(missionTotal, Math.round(input.missionPreviouslyWrongCount ?? 0))
  );
  const priorStandardItemAssisted = Boolean(input.priorStandardItemAssisted);

  const indMissions =
    typeof input.independentMissionCorrectCount === 'number'
      ? Math.max(0, Math.min(missionCorrect, Math.round(input.independentMissionCorrectCount)))
      : Math.max(0, missionCorrect - missionHintsUsed - missionPreviouslyWrong);
  const asstMissions = Math.max(0, missionCorrect - indMissions);

  const builderCorrect = input.builderStatus === 'correct';
  const builderIndependent = builderCorrect && !builderHintUsed && builderWrongSubmissions === 0;
  const builderAssisted = builderCorrect && (builderHintUsed || builderWrongSubmissions > 0);

  const independentCorrectCount = (builderIndependent ? 1 : 0) + indMissions;
  const assistedCorrectCount = (builderAssisted ? 1 : 0) + asstMissions;
  const totalCorrect = independentCorrectCount + assistedCorrectCount;
  const totalItems = 1 + missionTotal;
  const wasAssisted =
    builderHintUsed ||
    builderWrongSubmissions > 0 ||
    missionHintsUsed > 0 ||
    missionPreviouslyWrong > 0;

  // 1. Zero evidence
  if (input.score <= 0 || totalCorrect === 0) {
    return {
      builderIndependent: false,
      builderAssisted: false,
      independentMissionCorrectCount: 0,
      assistedMissionCorrectCount: 0,
      independentCorrectCount: 0,
      assistedCorrectCount: 0,
      totalCorrect: 0,
      totalItems,
      wasAssisted,
      assessedStars: 0,
      outcome: 'no_evidence',
      explanationSummary:
        'No correct mathematical evidence was recorded (0/4). Zero mastery stars and zero mastery XP were awarded.',
      remainingRequirements:
        'Solve at least 2 items independently for Foundational Mastery (1★), or solve the builder on the first try plus all 3 missions without hints for Independent Full Mastery (3★).',
    };
  }

  // 2. Clean Unaided 4/4 -> Independent Full Mastery (3★ + Independent Bonus),
  //    UNLESS this exact Standard Challenge item was already exposed with help in an earlier attempt.
  if (independentCorrectCount >= totalItems && builderIndependent && !wasAssisted) {
    if (priorStandardItemAssisted) {
      return {
        builderIndependent,
        builderAssisted,
        independentMissionCorrectCount: indMissions,
        assistedMissionCorrectCount: asstMissions,
        independentCorrectCount,
        assistedCorrectCount,
        totalCorrect,
        totalItems,
        wasAssisted: true,
        assessedStars: 2,
        outcome: 'assisted_mastery',
        explanationSummary:
          'You completed the Standard Challenge without new hints, but this item set was previously assisted in an earlier run. Replaying already-revealed items cannot grant Independent Full Mastery.',
        remainingRequirements:
          'Launch the Fresh Alternative Challenge and solve its new builder item on the first try plus all 3 fresh missions without hints to earn Independent Full Mastery (3/3★) and the +45 XP Independent Bonus.',
      };
    }
    return {
      builderIndependent,
      builderAssisted,
      independentMissionCorrectCount: indMissions,
      assistedMissionCorrectCount: asstMissions,
      independentCorrectCount,
      assistedCorrectCount,
      totalCorrect,
      totalItems,
      wasAssisted: false,
      assessedStars: 3,
      outcome: 'independent_full_mastery',
      explanationSummary: `Independent Full Mastery achieved! You solved the builder on your first try and answered all ${missionTotal}/${missionTotal} missions correctly with zero hints.`,
      remainingRequirements: 'Maximum documented independent mastery (3/3★, 675 score, 300 Mastery XP) reached for this concept.',
    };
  }

  // Build specific reasons why independent full mastery was not reached
  const assistanceNotes: string[] = [];
  if (builderHintUsed) assistanceNotes.push('Hint Crystal was opened on the builder');
  if (builderWrongSubmissions > 0) {
    assistanceNotes.push(
      `the builder required ${builderWrongSubmissions} prior correction${builderWrongSubmissions > 1 ? 's' : ''}`
    );
  }
  if (input.builderStatus === 'skipped') assistanceNotes.push('the builder was skipped');
  if (missionHintsUsed > 0) {
    assistanceNotes.push(
      `a hint was used on ${missionHintsUsed} mission${missionHintsUsed > 1 ? 's' : ''}`
    );
  }
  if (missionPreviouslyWrong > 0) {
    assistanceNotes.push(
      `${missionPreviouslyWrong} mission${missionPreviouslyWrong > 1 ? 's were' : ' was'} previously answered incorrectly on this item`
    );
  }
  const wrongMissions = missionTotal - missionCorrect;
  if (wrongMissions > 0) {
    assistanceNotes.push(`${wrongMissions} mission${wrongMissions > 1 ? 's were' : ' was'} missed`);
  }
  const reasonsText = assistanceNotes.join('; ');

  // 3. Assessed Stars strictly from INDEPENDENT correct evidence (capped at 2★ whenever assisted)
  const indRatio = independentCorrectCount / totalItems;
  if (indRatio >= 0.75) {
    // 3/4 independent items -> 2★
    const outcome: ChallengeOutcomeKind = wasAssisted ? 'assisted_mastery' : 'mastered';
    return {
      builderIndependent,
      builderAssisted,
      independentMissionCorrectCount: indMissions,
      assistedMissionCorrectCount: asstMissions,
      independentCorrectCount,
      assistedCorrectCount,
      totalCorrect,
      totalItems,
      wasAssisted,
      assessedStars: 2,
      outcome,
      explanationSummary: wasAssisted
        ? `Assisted practice recorded (${totalCorrect}/${totalItems} solved, ${independentCorrectCount}/${totalItems} independently) because ${reasonsText}. Partial assessed mastery (2/3★) is credited for your unaided answers, without the Independent Full-Mastery award.`
        : `Strong assessed mastery (2/3★) earned with ${independentCorrectCount}/${totalItems} independently correct answers (${reasonsText}).`,
      remainingRequirements:
        'Complete a Fresh Alternative Challenge with a first-try unaided builder solve and all 3 missions correct without hints to earn Independent Full Mastery (3/3★) and the +45 XP Independent Bonus.',
    };
  }

  if (indRatio >= 0.5) {
    // 2/4 independent items -> 1★
    const outcome: ChallengeOutcomeKind = wasAssisted ? 'assisted_mastery' : 'mastered';
    return {
      builderIndependent,
      builderAssisted,
      independentMissionCorrectCount: indMissions,
      assistedMissionCorrectCount: asstMissions,
      independentCorrectCount,
      assistedCorrectCount,
      totalCorrect,
      totalItems,
      wasAssisted,
      assessedStars: 1,
      outcome,
      explanationSummary: wasAssisted
        ? `Assisted practice recorded (${totalCorrect}/${totalItems} solved, ${independentCorrectCount}/${totalItems} independently) because ${reasonsText}. Foundational assessed mastery (1/3★) is credited for your unaided answers.`
        : `Foundational assessed mastery (1/3★) earned with ${independentCorrectCount}/${totalItems} independently correct answers (${reasonsText}).`,
      remainingRequirements:
        'Earn 3/4 independent items for 2★, or complete a Fresh Alternative Challenge cleanly (first-try unaided builder + 3 unhinted missions) for Independent Full Mastery (3/3★).',
    };
  }

  // 4. Fewer than 2 independent items -> 0 assessed stars (assisted practice or partial practice only)
  const outcome: ChallengeOutcomeKind = wasAssisted ? 'assisted_practice' : 'practice_only';
  return {
    builderIndependent,
    builderAssisted,
    independentMissionCorrectCount: indMissions,
    assistedMissionCorrectCount: asstMissions,
    independentCorrectCount,
    assistedCorrectCount,
    totalCorrect,
    totalItems,
    wasAssisted,
    assessedStars: 0,
    outcome,
    explanationSummary: wasAssisted
      ? `Assisted practice recorded (${totalCorrect}/${totalItems} solved, ${independentCorrectCount}/${totalItems} independently) because ${reasonsText}. Assisted work earns practice credit only — 0 assessed mastery stars.`
      : `Partial practice recorded (${independentCorrectCount}/${totalItems} independently correct). At least 2/${totalItems} independent answers are required for assessed mastery.`,
    remainingRequirements:
      'Try a Fresh Alternative Challenge without hints: solve at least 2 items independently for 1★ (unlocks Campaign gates), or all 4 cleanly for 3/3★ Independent Full Mastery.',
  };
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
  // 3-Star Independent Mastery badge strictly requires verified independent full mastery!
  if (assessedEntries.some((c) => c.assessedStars === 3 && c.hasIndependentFullMastery)) {
    badges.push('perfect-constellation');
  }
  if (assessedEntries.length >= 5) badges.push('k12-voyager');
  if (assessedEntries.length >= 12) badges.push('grand-architect');

  return badges;
}

/**
 * Immediately persist answer-revealing Hint Crystal exposure on a builder item,
 * keyed by profile, concept, variant, and stable builder identity.
 * Does NOT award XP, stars, or increment completed attempts.
 */
export function applyBuilderHintExposed(
  prev: GameProgressState,
  conceptId: string,
  variantKind: ChallengeVariantKind,
  timestamp: number = Date.now()
): GameProgressState {
  const existing = prev.concepts[conceptId] ?? createEmptyConceptProgress();
  const itemKey = makeBuilderItemKey(prev.profileMode, conceptId, variantKind);
  const existingLedger = existing.itemEvidence ?? {};
  const prevItem = existingLedger[itemKey];

  if (prevItem?.hintExposed) return prev;

  const nextItem: DurableItemEvidence = {
    itemKey,
    profileMode: prev.profileMode,
    conceptId,
    variantKind,
    itemKind: 'builder',
    itemId: 'builder',
    hintExposed: true,
    hintExposedAt: prevItem?.hintExposedAt ?? timestamp,
    wrongSubmissions: prevItem?.wrongSubmissions ?? 0,
    firstBuilderSubmission: prevItem?.firstBuilderSubmission ?? null,
    updatedAt: timestamp,
  };

  return {
    ...prev,
    concepts: {
      ...prev.concepts,
      [conceptId]: {
        ...existing,
        provenance: 'verified_item_evidence',
        primaryExposedWithHelp:
          variantKind === 'primary' ? true : existing.primaryExposedWithHelp,
        itemEvidence: {
          ...existingLedger,
          [itemKey]: nextItem,
        },
        lastPlayedAt: timestamp,
      },
    },
  };
}

/**
 * Immediately persist a builder Lock In & Check submission (preserving the original first submission
 * and accumulating failed checks durably before any challenge completion).
 */
export function applyBuilderCheckRecorded(
  prev: GameProgressState,
  conceptId: string,
  variantKind: ChallengeVariantKind,
  snapshot: BuilderSubmissionSnapshot,
  timestamp: number = Date.now()
): GameProgressState {
  const existing = prev.concepts[conceptId] ?? createEmptyConceptProgress();
  const itemKey = makeBuilderItemKey(prev.profileMode, conceptId, variantKind);
  const existingLedger = existing.itemEvidence ?? {};
  const prevItem = existingLedger[itemKey];

  const hintExposed = Boolean(prevItem?.hintExposed || snapshot.hintExposedBeforeSubmission);
  const wrongSubmissions = (prevItem?.wrongSubmissions ?? 0) + (snapshot.passed ? 0 : 1);
  const firstBuilderSubmission: BuilderSubmissionSnapshot = prevItem?.firstBuilderSubmission ?? {
    ...snapshot,
    hintExposedBeforeSubmission: hintExposed,
    recordedAt: snapshot.recordedAt ?? timestamp,
  };

  const nextItem: DurableItemEvidence = {
    itemKey,
    profileMode: prev.profileMode,
    conceptId,
    variantKind,
    itemKind: 'builder',
    itemId: 'builder',
    hintExposed,
    hintExposedAt: prevItem?.hintExposedAt ?? (hintExposed ? timestamp : undefined),
    wrongSubmissions,
    firstBuilderSubmission,
    updatedAt: timestamp,
  };

  return {
    ...prev,
    concepts: {
      ...prev.concepts,
      [conceptId]: {
        ...existing,
        provenance: 'verified_item_evidence',
        primaryExposedWithHelp:
          variantKind === 'primary' && (hintExposed || wrongSubmissions > 0)
            ? true
            : existing.primaryExposedWithHelp,
        itemEvidence: {
          ...existingLedger,
          [itemKey]: nextItem,
        },
        lastPlayedAt: timestamp,
      },
    },
  };
}

/**
 * Immediately persist answer-revealing mentor hint exposure on a mission item,
 * keyed by profile, concept, variant, and stable questionId.
 */
export function applyMissionHintExposed(
  prev: GameProgressState,
  conceptId: string,
  variantKind: ChallengeVariantKind,
  questionId: string,
  timestamp: number = Date.now()
): GameProgressState {
  const existing = prev.concepts[conceptId] ?? createEmptyConceptProgress();
  const itemKey = makeMissionItemKey(prev.profileMode, conceptId, variantKind, questionId);
  const existingLedger = existing.itemEvidence ?? {};
  const prevItem = existingLedger[itemKey];

  if (prevItem?.hintExposed) return prev;

  const nextItem: DurableItemEvidence = {
    itemKey,
    profileMode: prev.profileMode,
    conceptId,
    variantKind,
    itemKind: 'mission',
    itemId: questionId,
    hintExposed: true,
    hintExposedAt: prevItem?.hintExposedAt ?? timestamp,
    wrongSubmissions: prevItem?.wrongSubmissions ?? 0,
    firstMissionSubmission: prevItem?.firstMissionSubmission ?? null,
    updatedAt: timestamp,
  };

  return {
    ...prev,
    concepts: {
      ...prev.concepts,
      [conceptId]: {
        ...existing,
        provenance: 'verified_item_evidence',
        primaryExposedWithHelp:
          variantKind === 'primary' ? true : existing.primaryExposedWithHelp,
        itemEvidence: {
          ...existingLedger,
          [itemKey]: nextItem,
        },
        lastPlayedAt: timestamp,
      },
    },
  };
}

/**
 * Immediately persist a mission's first answer selection (preserving the original first submission
 * and wrong-answer history durably before any challenge completion).
 */
export function applyMissionSubmissionRecorded(
  prev: GameProgressState,
  conceptId: string,
  variantKind: ChallengeVariantKind,
  questionId: string,
  submission: MissionSubmissionSnapshot
): GameProgressState {
  const existing = prev.concepts[conceptId] ?? createEmptyConceptProgress();
  const itemKey = makeMissionItemKey(prev.profileMode, conceptId, variantKind, questionId);
  const existingLedger = existing.itemEvidence ?? {};
  const prevItem = existingLedger[itemKey];

  const hintExposed = Boolean(prevItem?.hintExposed || submission.hintExposedBeforeSubmission);
  const wrongSubmissions = (prevItem?.wrongSubmissions ?? 0) + (submission.correct ? 0 : 1);
  const firstMissionSubmission: MissionSubmissionSnapshot = prevItem?.firstMissionSubmission ?? {
    ...submission,
    hintExposedBeforeSubmission: hintExposed,
  };

  const nextItem: DurableItemEvidence = {
    itemKey,
    profileMode: prev.profileMode,
    conceptId,
    variantKind,
    itemKind: 'mission',
    itemId: questionId,
    hintExposed,
    hintExposedAt: prevItem?.hintExposedAt ?? (hintExposed ? submission.recordedAt : undefined),
    wrongSubmissions,
    firstMissionSubmission,
    updatedAt: submission.recordedAt,
  };

  return {
    ...prev,
    concepts: {
      ...prev.concepts,
      [conceptId]: {
        ...existing,
        provenance: 'verified_item_evidence',
        itemEvidence: {
          ...existingLedger,
          [itemKey]: nextItem,
        },
        lastPlayedAt: submission.recordedAt,
      },
    },
  };
}

/** Record an assessed challenge submission with authoritative durable item merging, strict idempotency & non-repeating bonuses. */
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

  const completedAt = input.completedAt ?? Date.now();
  const variantKind = input.variantKind ?? 'primary';
  const existingLedger = existing.itemEvidence ?? {};
  const nextLedger: Record<string, DurableItemEvidence> = { ...existingLedger };

  // 1. Authoritatively merge builder evidence with durable per-item record
  const builderKey = makeBuilderItemKey(prev.profileMode, conceptId, variantKind);
  const durableBuilder = existingLedger[builderKey];
  const effectiveBuilderHintUsed = Boolean(input.builderHintUsed || durableBuilder?.hintExposed);
  const effectiveBuilderWrongSubmissions = Math.max(
    Math.max(0, Math.round(input.builderWrongSubmissions ?? 0)),
    durableBuilder?.wrongSubmissions ?? 0
  );
  const effectiveBuilderFirstSubmission =
    durableBuilder?.firstBuilderSubmission ?? input.builderFirstSubmission ?? null;

  if (
    effectiveBuilderHintUsed ||
    effectiveBuilderWrongSubmissions > 0 ||
    effectiveBuilderFirstSubmission !== null
  ) {
    nextLedger[builderKey] = {
      itemKey: builderKey,
      profileMode: prev.profileMode,
      conceptId,
      variantKind,
      itemKind: 'builder',
      itemId: 'builder',
      hintExposed: effectiveBuilderHintUsed,
      hintExposedAt:
        durableBuilder?.hintExposedAt ?? (effectiveBuilderHintUsed ? completedAt : undefined),
      wrongSubmissions: effectiveBuilderWrongSubmissions,
      firstBuilderSubmission: effectiveBuilderFirstSubmission,
      updatedAt: completedAt,
    };
  }

  // 2. Authoritatively merge mission evidence with durable per-item records & recompute score if needed
  const inputMissions = input.missionEvidence ?? [];
  let effectiveMissionEvidence: MissionAttemptEvidence[] = [];
  let effectiveMissionCorrectCount = Math.max(0, Math.round(input.missionCorrectCount));
  let effectiveMissionHintsUsedCount = Math.max(0, Math.round(input.missionHintsUsedCount ?? 0));
  let effectiveMissionPreviouslyWrongCount = 0;
  let effectiveIndependentMissionCorrectCount =
    typeof input.independentMissionCorrectCount === 'number'
      ? Math.max(0, Math.round(input.independentMissionCorrectCount))
      : Math.max(0, effectiveMissionCorrectCount - effectiveMissionHintsUsedCount);

  let authoritativeScore = Math.max(
    0,
    Math.min(MASTERY_REWARDS.MAX_CHALLENGE_SCORE, Math.round(input.score))
  );
  let authoritativeAssistedScore = Math.max(
    0,
    Math.min(authoritativeScore, Math.round(input.assistedScore ?? 0))
  );
  let authoritativeIndependentScore =
    typeof input.independentScore === 'number'
      ? Math.max(0, Math.min(authoritativeScore, Math.round(input.independentScore)))
      : Math.max(0, authoritativeScore - authoritativeAssistedScore);

  if (inputMissions.length > 0) {
    let indScore = 0;
    let asstScore = 0;
    let streak = 0;

    if (input.builderStatus === 'correct') {
      if (!effectiveBuilderHintUsed && effectiveBuilderWrongSubmissions === 0) {
        indScore += MASTERY_REWARDS.BUILDER_SCORE;
        streak = 1;
      } else {
        asstScore += MASTERY_REWARDS.ASSISTED_BUILDER_SCORE;
        streak = 0;
      }
    }

    let corrCount = 0;
    let hintCount = 0;
    let prevWrongCount = 0;
    let indMissionCount = 0;

    effectiveMissionEvidence = inputMissions.map((m) => {
      const mKey = makeMissionItemKey(prev.profileMode, conceptId, variantKind, m.questionId);
      const durableMission = existingLedger[mKey];
      const hintUsed = Boolean(m.hintUsed || durableMission?.hintExposed);
      // Previously wrong applies ONLY when the learner answers correctly AFTER an earlier recorded wrong submission on this item
      const previouslyWrong = Boolean(
        m.correct &&
          (m.previouslyWrong ||
            (durableMission?.firstMissionSubmission &&
              !durableMission.firstMissionSubmission.correct))
      );
      const independent = Boolean(m.correct && !hintUsed && !previouslyWrong);

      if (m.correct) corrCount += 1;
      if (hintUsed) hintCount += 1;
      if (previouslyWrong) prevWrongCount += 1;
      if (independent) {
        indMissionCount += 1;
        streak += 1;
        indScore +=
          MASTERY_REWARDS.MISSION_BASE_SCORE + streak * MASTERY_REWARDS.STREAK_BONUS_STEP;
      } else if (m.correct) {
        streak = 0;
        asstScore += MASTERY_REWARDS.ASSISTED_MISSION_SCORE;
      } else {
        streak = 0;
      }

      const prevFirst = durableMission?.firstMissionSubmission ?? null;
      const recordedFirst: MissionSubmissionSnapshot | null =
        prevFirst ??
        (m.firstOptionIndex !== null
          ? {
              optionIndex: m.firstOptionIndex,
              correct: m.correct,
              hintExposedBeforeSubmission: hintUsed,
              recordedAt: completedAt,
            }
          : null);

      nextLedger[mKey] = {
        itemKey: mKey,
        profileMode: prev.profileMode,
        conceptId,
        variantKind,
        itemKind: 'mission',
        itemId: m.questionId,
        hintExposed: hintUsed,
        hintExposedAt: durableMission?.hintExposedAt ?? (hintUsed ? completedAt : undefined),
        wrongSubmissions: Math.max(
          durableMission?.wrongSubmissions ?? 0,
          m.correct ? 0 : 1
        ),
        firstMissionSubmission: recordedFirst,
        updatedAt: completedAt,
      };

      return {
        ...m,
        hintUsed,
        previouslyWrong,
        independent,
      };
    });

    effectiveMissionCorrectCount = corrCount;
    effectiveMissionHintsUsedCount = hintCount;
    effectiveMissionPreviouslyWrongCount = prevWrongCount;
    effectiveIndependentMissionCorrectCount = indMissionCount;
    authoritativeIndependentScore = indScore;
    authoritativeAssistedScore = asstScore;
    authoritativeScore = Math.min(MASTERY_REWARDS.MAX_CHALLENGE_SCORE, indScore + asstScore);
  } else {
    // Fallback path for direct unit calls without per-mission array: still honor any durable variant item evidence!
    const variantSummary = summarizeVariantItemHistory(prev, conceptId, variantKind);
    const durableMissionHintCount = variantSummary.missionHintIds.length;
    const durableMissionWrongCount =
      effectiveMissionCorrectCount > 0 ? variantSummary.missionWrongIds.length : 0;

    const durableOverrodeBuilder =
      (effectiveBuilderHintUsed && !input.builderHintUsed) ||
      effectiveBuilderWrongSubmissions > Math.max(0, Math.round(input.builderWrongSubmissions ?? 0));
    const durableOverrodeMissions =
      durableMissionHintCount > effectiveMissionHintsUsedCount || durableMissionWrongCount > 0;

    effectiveMissionHintsUsedCount = Math.max(
      effectiveMissionHintsUsedCount,
      Math.min(input.missionTotalCount, durableMissionHintCount)
    );
    effectiveMissionPreviouslyWrongCount = Math.min(
      Math.max(0, effectiveMissionCorrectCount - effectiveMissionHintsUsedCount),
      durableMissionWrongCount
    );
    effectiveIndependentMissionCorrectCount = Math.max(
      0,
      Math.min(
        effectiveIndependentMissionCorrectCount,
        effectiveMissionCorrectCount -
          effectiveMissionHintsUsedCount -
          effectiveMissionPreviouslyWrongCount
      )
    );

    if (durableOverrodeBuilder || durableOverrodeMissions) {
      let indScore = 0;
      let asstScore = 0;
      let streak = 0;
      if (input.builderStatus === 'correct') {
        if (!effectiveBuilderHintUsed && effectiveBuilderWrongSubmissions === 0) {
          indScore += MASTERY_REWARDS.BUILDER_SCORE;
          streak = 1;
        } else {
          asstScore += MASTERY_REWARDS.ASSISTED_BUILDER_SCORE;
          streak = 0;
        }
      }
      const asstMissions = Math.max(
        0,
        effectiveMissionCorrectCount - effectiveIndependentMissionCorrectCount
      );
      for (let i = 0; i < effectiveIndependentMissionCorrectCount; i += 1) {
        streak += 1;
        indScore +=
          MASTERY_REWARDS.MISSION_BASE_SCORE + streak * MASTERY_REWARDS.STREAK_BONUS_STEP;
      }
      asstScore += asstMissions * MASTERY_REWARDS.ASSISTED_MISSION_SCORE;
      authoritativeIndependentScore = indScore;
      authoritativeAssistedScore = asstScore;
      authoritativeScore = Math.min(MASTERY_REWARDS.MAX_CHALLENGE_SCORE, indScore + asstScore);
    }
  }

  const sanitizedScore = Math.max(
    0,
    Math.min(MASTERY_REWARDS.MAX_CHALLENGE_SCORE, Math.round(authoritativeScore))
  );

  // Fallback guard for older v2 saves that flagged primaryExposedWithHelp without an item ledger
  const priorStandardItemAssisted =
    variantKind === 'primary' &&
    Boolean(existing.primaryExposedWithHelp) &&
    !existing.hasIndependentFullMastery;

  const evalRes = evaluateAssessedStars({
    builderStatus: input.builderStatus,
    builderHintUsed: effectiveBuilderHintUsed,
    builderWrongSubmissions: effectiveBuilderWrongSubmissions,
    missionCorrectCount: effectiveMissionCorrectCount,
    missionTotalCount: input.missionTotalCount,
    missionHintsUsedCount: effectiveMissionHintsUsedCount,
    missionPreviouslyWrongCount: effectiveMissionPreviouslyWrongCount,
    independentMissionCorrectCount: effectiveIndependentMissionCorrectCount,
    score: sanitizedScore,
    priorStandardItemAssisted,
  });

  // Separate independent score (eligible for mastery XP) from assisted score (practice only)
  const sanitizedAssistedScore = Math.max(
    0,
    Math.min(sanitizedScore, Math.round(authoritativeAssistedScore))
  );
  const rawIndependentScore = Math.max(
    0,
    Math.min(sanitizedScore, Math.round(authoritativeIndependentScore))
  );
  // If replaying a previously-assisted Standard item without item-level breakdown, cap score at assisted ceiling
  const sanitizedIndependentScore =
    priorStandardItemAssisted && evalRes.wasAssisted && evalRes.assessedStars <= 2
      ? Math.min(rawIndependentScore, Math.max(existing.highestRewardedScore, 450))
      : rawIndependentScore;

  let masteryXpAwarded = 0;
  let practiceXpAwarded = 0;
  let firstMasteryBonusAwarded = false;
  let independentFullMasteryBonusAwarded = false;

  let firstMasteryBonusClaimed = existing.firstMasteryBonusClaimed;
  let independentFullMasteryBonusClaimed = existing.independentFullMasteryBonusClaimed;
  let practiceRewardClaimed = existing.practiceRewardClaimed;
  let assistedPracticeRewardClaimed = existing.assistedPracticeRewardClaimed;
  let highestRewardedStars = existing.highestRewardedStars;
  let highestRewardedScore = existing.highestRewardedScore;

  const earnedMastery = evalRes.assessedStars >= 1;

  if (earnedMastery) {
    // 1. One-time first-completion mastery bonus (never awarded twice!)
    if (!firstMasteryBonusClaimed) {
      masteryXpAwarded += MASTERY_REWARDS.FIRST_MASTERY_BONUS_XP;
      firstMasteryBonusClaimed = true;
      firstMasteryBonusAwarded = true;
    }
    // 2. One-time Independent Full Mastery bonus (ONLY on clean 4/4 unaided 3★!)
    if (evalRes.outcome === 'independent_full_mastery' && !independentFullMasteryBonusClaimed) {
      masteryXpAwarded += MASTERY_REWARDS.INDEPENDENT_FULL_MASTERY_BONUS_XP;
      independentFullMasteryBonusClaimed = true;
      independentFullMasteryBonusAwarded = true;
    }
    // 3. Incremental star-tier mastery XP (only for newly gained assessed star tiers)
    const starDelta = Math.max(0, evalRes.assessedStars - highestRewardedStars);
    if (starDelta > 0) {
      masteryXpAwarded += starDelta * MASTERY_REWARDS.STAR_TIER_XP;
      highestRewardedStars = evalRes.assessedStars;
    }
    // 4. Incremental score mastery XP strictly on INDEPENDENT score above prior rewarded score
    const scoreDelta = Math.max(0, sanitizedIndependentScore - highestRewardedScore);
    if (scoreDelta > 0) {
      masteryXpAwarded += Math.round(scoreDelta * MASTERY_REWARDS.SCORE_XP_RATE);
      highestRewardedScore = sanitizedIndependentScore;
    }
    // One-time assisted practice credit if this run also involved assisted practice items
    if (evalRes.assistedCorrectCount > 0 && !assistedPracticeRewardClaimed) {
      practiceXpAwarded += MASTERY_REWARDS.ASSISTED_PRACTICE_XP;
      assistedPracticeRewardClaimed = true;
    }
  } else if (evalRes.outcome === 'assisted_practice') {
    // Assisted work below mastery threshold: one-time Practice XP, ZERO mastery stars & ZERO mastery XP
    if (!assistedPracticeRewardClaimed) {
      practiceXpAwarded += MASTERY_REWARDS.ASSISTED_PRACTICE_XP;
      assistedPracticeRewardClaimed = true;
    }
  } else if (evalRes.outcome === 'practice_only') {
    // Partial positive evidence (1/4): modest one-time Practice XP, ZERO mastery stars & ZERO mastery XP
    if (!practiceRewardClaimed) {
      practiceXpAwarded += MASTERY_REWARDS.PARTIAL_PRACTICE_XP;
      practiceRewardClaimed = true;
    }
  }
  // When evalRes.outcome === 'no_evidence' (score === 0 or 0 correct):
  // masteryXpAwarded = 0, practiceXpAwarded = 0, assessedStars = 0!

  const evidence: ChallengeEvidenceRecord = {
    attemptId: input.attemptId,
    variantKind,
    variantLabel:
      input.variantLabel ??
      (variantKind === 'fresh' ? 'Fresh Alternative Challenge' : 'Standard Challenge'),
    builderStatus: input.builderStatus,
    builderHintUsed: effectiveBuilderHintUsed,
    builderWrongSubmissions: effectiveBuilderWrongSubmissions,
    builderIndependent: evalRes.builderIndependent,
    builderAssisted: evalRes.builderAssisted,
    builderFirstSubmission: effectiveBuilderFirstSubmission,
    missionCorrectCount: effectiveMissionCorrectCount,
    missionTotalCount: Math.max(1, Math.round(input.missionTotalCount)),
    missionHintsUsedCount: effectiveMissionHintsUsedCount,
    missionPreviouslyWrongCount: effectiveMissionPreviouslyWrongCount,
    independentMissionCorrectCount: evalRes.independentMissionCorrectCount,
    assistedMissionCorrectCount: evalRes.assistedMissionCorrectCount,
    missionEvidence: effectiveMissionEvidence,
    independentCorrectCount: evalRes.independentCorrectCount,
    assistedCorrectCount: evalRes.assistedCorrectCount,
    totalCorrect: evalRes.totalCorrect,
    totalItems: evalRes.totalItems,
    wasAssisted: evalRes.wasAssisted,
    score: sanitizedScore,
    independentScore: sanitizedIndependentScore,
    assistedScore: sanitizedAssistedScore,
    assessedStars: evalRes.assessedStars,
    outcome: evalRes.outcome,
    masteryXpAwarded,
    practiceXpAwarded,
    firstMasteryBonusAwarded,
    independentFullMasteryBonusAwarded,
    explanationSummary: evalRes.explanationSummary,
    remainingRequirements: evalRes.remainingRequirements,
    completedAt,
  };

  const nextAssessedStars = Math.max(existing.assessedStars, evalRes.assessedStars);
  const nextHasIndependentFullMastery =
    existing.hasIndependentFullMastery || evalRes.outcome === 'independent_full_mastery';

  const nextPrimaryExposedWithHelp =
    Boolean(existing.primaryExposedWithHelp) ||
    (variantKind === 'primary' && evalRes.wasAssisted);

  const nextConcept: ConceptProgress = {
    ...existing,
    stars: nextAssessedStars,
    assessedStars: nextAssessedStars,
    hasIndependentFullMastery: nextHasIndependentFullMastery,
    bestScore: Math.max(existing.bestScore, sanitizedScore),
    bestIndependentScore: Math.max(existing.bestIndependentScore, sanitizedIndependentScore),
    attempts: existing.attempts + 1,
    assessedAttempts: existing.assessedAttempts + (earnedMastery ? 1 : 0),
    practiceCompletions: existing.practiceCompletions + (!earnedMastery ? 1 : 0),
    assistedAttempts: existing.assistedAttempts + (evalRes.wasAssisted ? 1 : 0),
    primaryExposedWithHelp: nextPrimaryExposedWithHelp,
    firstMasteryBonusClaimed,
    independentFullMasteryBonusClaimed,
    practiceRewardClaimed,
    assistedPracticeRewardClaimed,
    highestRewardedStars,
    highestRewardedScore,
    legacyPracticeOnly: nextAssessedStars >= 1 ? false : existing.legacyPracticeOnly,
    provenance: 'verified_item_evidence',
    itemEvidence: nextLedger,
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
    streakDays: prev.streakDays === 0 && earnedMastery ? 1 : prev.streakDays,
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
 * Schema-aware upgrade from legacy v1 progress payloads (or earlier v2 payloads) to current v2.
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

  // Already schema v2 — normalize defensively (preserving persisted assisted/independent evidence)
  if (parsed.schemaVersion === 2 && parsed.concepts && typeof parsed.concepts === 'object') {
    const normalizedConcepts: Record<string, ConceptProgress> = {};
    for (const [id, c] of Object.entries(parsed.concepts)) {
      if (!c || typeof c !== 'object') continue;
      const assessed = c.legacyPracticeOnly
        ? 0
        : Math.max(0, Math.min(3, Math.floor(c.assessedStars ?? 0)));
      const inferredFullMastery =
        typeof c.hasIndependentFullMastery === 'boolean'
          ? c.hasIndependentFullMastery
          : assessed === 3 && !(c.lastEvidence?.wasAssisted ?? false);

      // Normalize item-level evidence ledger and backfill any known builder/mission evidence from lastEvidence
      const normalizedItemEvidence: Record<string, DurableItemEvidence> = {};
      if (c.itemEvidence && typeof c.itemEvidence === 'object') {
        for (const [k, item] of Object.entries(c.itemEvidence)) {
          if (!item || typeof item !== 'object') continue;
          // Enforce strict profile isolation even on malformed imported records
          if (item.profileMode && item.profileMode !== profileMode) continue;
          normalizedItemEvidence[k] = {
            ...item,
            profileMode,
            conceptId: item.conceptId ?? id,
            hintExposed: Boolean(item.hintExposed),
            wrongSubmissions: Math.max(0, Math.round(item.wrongSubmissions ?? 0)),
          };
        }
      }

      if (c.lastEvidence && Object.keys(normalizedItemEvidence).length === 0) {
        const ev = c.lastEvidence;
        const evVariant: ChallengeVariantKind = ev.variantKind === 'fresh' ? 'fresh' : 'primary';
        if (
          ev.builderHintUsed ||
          (ev.builderWrongSubmissions ?? 0) > 0 ||
          ev.builderFirstSubmission
        ) {
          const bKey = makeBuilderItemKey(profileMode, id, evVariant);
          normalizedItemEvidence[bKey] = {
            itemKey: bKey,
            profileMode,
            conceptId: id,
            variantKind: evVariant,
            itemKind: 'builder',
            itemId: 'builder',
            hintExposed: Boolean(ev.builderHintUsed),
            wrongSubmissions: Math.max(0, Math.round(ev.builderWrongSubmissions ?? 0)),
            firstBuilderSubmission: ev.builderFirstSubmission ?? null,
            updatedAt: ev.completedAt ?? Date.now(),
          };
        }
        if (Array.isArray(ev.missionEvidence)) {
          for (const m of ev.missionEvidence) {
            if (!m?.questionId) continue;
            const mKey = makeMissionItemKey(profileMode, id, evVariant, m.questionId);
            normalizedItemEvidence[mKey] = {
              itemKey: mKey,
              profileMode,
              conceptId: id,
              variantKind: evVariant,
              itemKind: 'mission',
              itemId: m.questionId,
              hintExposed: Boolean(m.hintUsed),
              wrongSubmissions: m.correct ? 0 : 1,
              firstMissionSubmission:
                m.firstOptionIndex !== null
                  ? {
                      optionIndex: m.firstOptionIndex,
                      correct: Boolean(m.correct),
                      hintExposedBeforeSubmission: Boolean(m.hintUsed),
                      recordedAt: ev.completedAt ?? Date.now(),
                    }
                  : null,
              updatedAt: ev.completedAt ?? Date.now(),
            };
          }
        }
      }

      const hasExplicitItemLedger =
        Boolean(c.itemEvidence && Object.keys(c.itemEvidence).length > 0) ||
        Boolean(c.lastEvidence && typeof c.lastEvidence.builderHintUsed === 'boolean');
      const inferredProvenance: ProgressProvenance | undefined =
        c.provenance ??
        (c.legacyPracticeOnly
          ? 'legacy_ambiguous_practice'
          : hasExplicitItemLedger
            ? 'verified_item_evidence'
            : (c.attempts ?? 0) > 0 || assessed > 0
              ? 'legacy_v2_without_item_ledger'
              : undefined);

      normalizedConcepts[id] = {
        ...createEmptyConceptProgress(),
        ...c,
        completedLenses: Array.isArray(c.completedLenses) ? c.completedLenses : [],
        stars: assessed,
        assessedStars: assessed,
        hasIndependentFullMastery: inferredFullMastery,
        independentFullMasteryBonusClaimed:
          typeof c.independentFullMasteryBonusClaimed === 'boolean'
            ? c.independentFullMasteryBonusClaimed
            : inferredFullMastery,
        bestScore: Math.max(0, Math.round(c.bestScore ?? 0)),
        bestIndependentScore: Math.max(
          0,
          Math.round(c.bestIndependentScore ?? (c.lastEvidence?.wasAssisted ? 0 : c.bestScore ?? 0))
        ),
        attempts: Math.max(0, Math.round(c.attempts ?? 0)),
        assessedAttempts: Math.max(0, Math.round(c.assessedAttempts ?? 0)),
        practiceCompletions: Math.max(0, Math.round(c.practiceCompletions ?? 0)),
        assistedAttempts: Math.max(0, Math.round(c.assistedAttempts ?? 0)),
        primaryExposedWithHelp: Boolean(
          c.primaryExposedWithHelp ||
            (c.lastEvidence?.variantKind === 'primary' && c.lastEvidence?.wasAssisted)
        ),
        provenance: inferredProvenance,
        itemEvidence: normalizedItemEvidence,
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
      ? legacy.completedLenses.filter(
          (l): l is ExplanationLens => l === 'concrete' || l === 'visual' || l === 'formal'
        )
      : [];
    const explored3D = Boolean(legacy.explored3D);
    const explored2D = Boolean(legacy.explored2D);
    const attempts = Math.max(0, Math.round(legacy.attempts ?? 0));
    const bestScore = Math.max(0, Math.round(legacy.bestScore ?? 0));
    const rawStars = Math.max(0, Math.min(3, Math.floor(legacy.stars ?? 0)));

    practiceXp += lenses.length * MASTERY_REWARDS.LENS_PRACTICE_XP;
    if (explored3D) practiceXp += MASTERY_REWARDS.LAB_PRACTICE_XP;
    if (explored2D) practiceXp += MASTERY_REWARDS.LAB_PRACTICE_XP;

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
    const isGenuineFullMastery = verifiedStars === 3;
    const isAmbiguousOrZeroPractice =
      !isGenuineMastery && (attempts >= 1 || rawStars >= 1 || bestScore > 0);

    let conceptPracticeRewardClaimed = false;
    const cappedScore = Math.min(bestScore, MASTERY_REWARDS.MAX_CHALLENGE_SCORE);

    if (isGenuineMastery) {
      masteryXp +=
        MASTERY_REWARDS.FIRST_MASTERY_BONUS_XP +
        (isGenuineFullMastery ? MASTERY_REWARDS.INDEPENDENT_FULL_MASTERY_BONUS_XP : 0) +
        verifiedStars * MASTERY_REWARDS.STAR_TIER_XP +
        Math.round(cappedScore * MASTERY_REWARDS.SCORE_XP_RATE);
    } else if (attempts >= 1 && bestScore > 0) {
      practiceXp += MASTERY_REWARDS.PARTIAL_PRACTICE_XP;
      conceptPracticeRewardClaimed = true;
    }

    migratedConcepts[conceptId] = {
      completedLenses: lenses,
      explored3D,
      explored2D,
      stars: verifiedStars,
      assessedStars: verifiedStars,
      hasIndependentFullMastery: isGenuineFullMastery,
      bestScore,
      bestIndependentScore: isGenuineMastery ? cappedScore : 0,
      attempts,
      assessedAttempts: isGenuineMastery ? 1 : 0,
      practiceCompletions: isGenuineMastery ? Math.max(0, attempts - 1) : attempts,
      assistedAttempts: 0,
      firstMasteryBonusClaimed: isGenuineMastery,
      independentFullMasteryBonusClaimed: isGenuineFullMastery,
      practiceRewardClaimed: conceptPracticeRewardClaimed,
      assistedPracticeRewardClaimed: false,
      highestRewardedStars: verifiedStars,
      highestRewardedScore: isGenuineMastery ? cappedScore : 0,
      legacyPracticeOnly: isAmbiguousOrZeroPractice ? true : undefined,
      provenance: isGenuineMastery
        ? 'legacy_v1_migrated'
        : isAmbiguousOrZeroPractice
          ? 'legacy_ambiguous_practice'
          : undefined,
      itemEvidence: {},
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
  const fullMasteryCount = entries.filter(
    (c) => !c.legacyPracticeOnly && c.assessedStars === 3 && c.hasIndependentFullMastery
  ).length;
  const totalAttempts = entries.reduce((acc, c) => acc + c.attempts, 0);
  const assistedAttempts = entries.reduce((acc, c) => acc + (c.assistedAttempts ?? 0), 0);
  const practiceOnlyCount = entries.filter(
    (c) => (c.legacyPracticeOnly || c.practiceCompletions > 0) && c.assessedStars === 0
  ).length;

  return {
    totalStars,
    masteredCount,
    fullMasteryCount,
    totalAttempts,
    assistedAttempts,
    practiceOnlyCount,
  };
}
