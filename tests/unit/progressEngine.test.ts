import { describe, expect, it } from 'vitest';
import {
  MASTERY_REWARDS,
  applyBuilderCheckRecorded,
  applyBuilderHintExposed,
  applyChallengeSubmission,
  applyMissionHintExposed,
  applyMissionSubmissionRecorded,
  createDemoShowcaseProgress,
  createEmptyLearnerProgress,
  evaluateAssessedStars,
  getConceptAssessedStars,
  makeBuilderItemKey,
  makeMissionItemKey,
  migrateProgressPayload,
  summarizeProgress,
  summarizeVariantItemHistory,
} from '../../src/domain/progressEngine';
import {
  ALL_CONCEPTS,
  CONCEPT_BY_ID,
  arePrerequisitesMet,
  getRecommendedNextConcepts,
  isConceptUnlocked,
} from '../../src/data/curriculumIndex';
import { resolveChallengeSet } from '../../src/domain/freshChallengeVariant';
import { evaluateFractionSubmission } from '../../src/domain/fractionBuilder';

describe('P0: Evidence-based Mastery Engine & Profiles', () => {
  it('starts a genuine new learner with zero XP, zero stars, zero attempts, zero badges, and closed prerequisite gates', () => {
    const fresh = createEmptyLearnerProgress();
    const summary = summarizeProgress(fresh);

    expect(fresh.schemaVersion).toBe(2);
    expect(fresh.profileMode).toBe('learner');
    expect(fresh.xp).toBe(0);
    expect(fresh.masteryXp).toBe(0);
    expect(fresh.practiceXp).toBe(0);
    expect(fresh.unlockedBadges).toEqual([]);
    expect(summary.totalStars).toBe(0);
    expect(summary.masteredCount).toBe(0);
    expect(summary.totalAttempts).toBe(0);

    // Prerequisite gates remain strictly closed on fresh profile
    expect(arePrerequisitesMet('k-counting-subitizing', fresh)).toBe(true); // root K concept
    expect(arePrerequisitesMet('k-joining-separating', fresh)).toBe(false); // requires k-counting-subitizing
    expect(arePrerequisitesMet('g12-integrals-ftc', fresh)).toBe(false); // requires g12-limits-derivatives + g5-volume-prisms

    const campaignMode = { ...fresh, explorerMode: false };
    expect(isConceptUnlocked('k-joining-separating', campaignMode)).toBe(false);
    expect(isConceptUnlocked('g12-integrals-ftc', campaignMode)).toBe(false);

    // Recommendations only include root concepts whose prerequisites are met
    const recs = getRecommendedNextConcepts(fresh);
    expect(recs.every((c) => c.prerequisites.length === 0)).toBe(true);
  });

  it('awards zero mastery stars and zero XP for a skipped builder and three wrong answers, leaving prerequisite gates closed', () => {
    const fresh = createEmptyLearnerProgress();
    const { nextState, evidence } = applyChallengeSubmission(fresh, 'g12-integrals-ftc', {
      attemptId: 'attempt-zero-1',
      builderStatus: 'skipped',
      missionCorrectCount: 0,
      missionTotalCount: 3,
      score: 0,
    });

    expect(evidence.builderStatus).toBe('skipped');
    expect(evidence.totalCorrect).toBe(0);
    expect(evidence.assessedStars).toBe(0);
    expect(evidence.outcome).toBe('no_evidence');
    expect(evidence.masteryXpAwarded).toBe(0);
    expect(evidence.practiceXpAwarded).toBe(0);
    expect(evidence.firstMasteryBonusAwarded).toBe(false);

    // State reflects attempt recorded as practice completion, zero mastery
    expect(nextState.xp).toBe(0);
    expect(nextState.masteryXp).toBe(0);
    expect(nextState.practiceXp).toBe(0);
    expect(nextState.unlockedBadges).toEqual([]);
    expect(getConceptAssessedStars(nextState, 'g12-integrals-ftc')).toBe(0);
    expect(nextState.concepts['g12-integrals-ftc'].attempts).toBe(1);
    expect(nextState.concepts['g12-integrals-ftc'].assessedAttempts).toBe(0);
    expect(nextState.concepts['g12-integrals-ftc'].practiceCompletions).toBe(1);

    // Reload round-trip preserves zero mastery and closed gates
    const reloaded = migrateProgressPayload(JSON.parse(JSON.stringify(nextState)), 'learner');
    expect(reloaded.xp).toBe(0);
    expect(summarizeProgress(reloaded).totalStars).toBe(0);
    expect(arePrerequisitesMet('k-joining-separating', reloaded)).toBe(false);
    expect(arePrerequisitesMet('g12-integrals-ftc', reloaded)).toBe(false);

    // Even attempting zero-evidence on a root concept never unlocks its downstream prerequisite gate
    const { nextState: afterRootZero } = applyChallengeSubmission(fresh, 'k-counting-subitizing', {
      attemptId: 'attempt-root-zero',
      builderStatus: 'skipped',
      missionCorrectCount: 0,
      missionTotalCount: 3,
      score: 0,
    });
    expect(arePrerequisitesMet('k-joining-separating', afterRootZero)).toBe(false);
  });

  it('separates partial practice (1/4) from assessed mastery (2/4, 3/4, 4/4)', () => {
    const fresh = createEmptyLearnerProgress();

    // 1/4 correct -> practice reward only, 0 mastery stars, 0 mastery XP, gate stays closed
    const partial = applyChallengeSubmission(fresh, 'k-counting-subitizing', {
      attemptId: 'attempt-partial-1',
      builderStatus: 'skipped',
      missionCorrectCount: 1,
      missionTotalCount: 3,
      score: 125,
    });
    expect(partial.evidence.outcome).toBe('practice_only');
    expect(partial.evidence.assessedStars).toBe(0);
    expect(partial.evidence.masteryXpAwarded).toBe(0);
    expect(partial.evidence.practiceXpAwarded).toBe(MASTERY_REWARDS.PARTIAL_PRACTICE_XP);
    expect(partial.nextState.masteryXp).toBe(0);
    expect(arePrerequisitesMet('k-joining-separating', partial.nextState)).toBe(false);

    // Repeating partial practice does not farm practice XP again
    const partialRepeat = applyChallengeSubmission(partial.nextState, 'k-counting-subitizing', {
      attemptId: 'attempt-partial-2',
      builderStatus: 'skipped',
      missionCorrectCount: 1,
      missionTotalCount: 3,
      score: 125,
    });
    expect(partialRepeat.evidence.practiceXpAwarded).toBe(0);
    expect(partialRepeat.nextState.practiceXp).toBe(MASTERY_REWARDS.PARTIAL_PRACTICE_XP);
  });

  it('awards exact documented maximum for correct builder + 3 correct missions and never double-awards first-completion bonus on repeats or upgrades', () => {
    const fresh = createEmptyLearnerProgress();

    // Direct 4/4 maximum run
    const maxRun = applyChallengeSubmission(fresh, 'g12-integrals-ftc', {
      attemptId: 'max-1',
      builderStatus: 'correct',
      missionCorrectCount: 3,
      missionTotalCount: 3,
      score: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    });
    expect(maxRun.evidence.assessedStars).toBe(3);
    expect(maxRun.evidence.firstMasteryBonusAwarded).toBe(true);
    expect(maxRun.evidence.masteryXpAwarded).toBe(MASTERY_REWARDS.MAX_CONCEPT_MASTERY_XP); // 45 + 120 + 135 = 300
    expect(maxRun.nextState.xp).toBe(300);
    expect(maxRun.nextState.unlockedBadges).toContain('first-spark');
    expect(maxRun.nextState.unlockedBadges).toContain('perfect-constellation');

    // Reopening / re-dispatching the same attemptId is strictly idempotent
    const reopened = applyChallengeSubmission(maxRun.nextState, 'g12-integrals-ftc', {
      attemptId: 'max-1',
      builderStatus: 'correct',
      missionCorrectCount: 3,
      missionTotalCount: 3,
      score: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    });
    expect(reopened.duplicate).toBe(true);
    expect(reopened.nextState.xp).toBe(300);
    expect(reopened.nextState.concepts['g12-integrals-ftc'].attempts).toBe(1);

    // Repeating same 4/4 evidence on a brand-new attempt awards 0 extra mastery XP and no duplicate bonus
    const repeated = applyChallengeSubmission(maxRun.nextState, 'g12-integrals-ftc', {
      attemptId: 'max-2',
      builderStatus: 'correct',
      missionCorrectCount: 3,
      missionTotalCount: 3,
      score: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    });
    expect(repeated.duplicate).toBe(false);
    expect(repeated.evidence.firstMasteryBonusAwarded).toBe(false);
    expect(repeated.evidence.masteryXpAwarded).toBe(0);
    expect(repeated.nextState.xp).toBe(300);

    // Intermediate run (2/4: builder skipped + 2 missions = 275) -> 1 star, unlocks gate
    const mid = applyChallengeSubmission(fresh, 'k-counting-subitizing', {
      attemptId: 'mid-1',
      builderStatus: 'skipped',
      missionCorrectCount: 2,
      missionTotalCount: 3,
      score: 275,
    });
    expect(mid.evidence.assessedStars).toBe(1);
    expect(mid.evidence.firstMasteryBonusAwarded).toBe(true);
    expect(mid.evidence.independentFullMasteryBonusAwarded).toBe(false);
    expect(mid.evidence.masteryXpAwarded).toBe(30 + 30 + Math.round(275 * 0.2)); // 30 + 30 + 55 = 115
    expect(arePrerequisitesMet('k-joining-separating', mid.nextState)).toBe(true);

    // Repeating same intermediate score awards 0 extra mastery XP
    const midRepeat = applyChallengeSubmission(mid.nextState, 'k-counting-subitizing', {
      attemptId: 'mid-2',
      builderStatus: 'skipped',
      missionCorrectCount: 2,
      missionTotalCount: 3,
      score: 275,
    });
    expect(midRepeat.evidence.firstMasteryBonusAwarded).toBe(false);
    expect(midRepeat.evidence.independentFullMasteryBonusAwarded).toBe(false);
    expect(midRepeat.evidence.masteryXpAwarded).toBe(0);
    expect(midRepeat.nextState.masteryXp).toBe(115);

    // Upgrading from intermediate (275, 1★) to max unaided (675, 3★) pays ONLY incremental delta up to exact 300 cap
    const upgrade = applyChallengeSubmission(midRepeat.nextState, 'k-counting-subitizing', {
      attemptId: 'mid-to-max',
      builderStatus: 'correct',
      missionCorrectCount: 3,
      missionTotalCount: 3,
      score: 675,
    });
    expect(upgrade.evidence.assessedStars).toBe(3);
    expect(upgrade.evidence.outcome).toBe('independent_full_mastery');
    expect(upgrade.evidence.firstMasteryBonusAwarded).toBe(false);
    expect(upgrade.evidence.independentFullMasteryBonusAwarded).toBe(true);
    expect(upgrade.evidence.masteryXpAwarded).toBe(45 + 2 * 30 + Math.round((675 - 275) * 0.2)); // 45 + 60 + 80 = 185
    expect(upgrade.nextState.masteryXp).toBe(MASTERY_REWARDS.MAX_CONCEPT_MASTERY_XP); // 115 + 185 = 300
  });

  it('keeps Demo Showcase tutorial achievements strictly isolated in the demo profile', () => {
    const learner = createEmptyLearnerProgress();
    const demo = createDemoShowcaseProgress();

    expect(demo.profileMode).toBe('demo');
    expect(summarizeProgress(demo).totalStars).toBe(3);
    expect(demo.xp).toBeGreaterThan(0);

    // Learner remains unaffected
    expect(learner.profileMode).toBe('learner');
    expect(summarizeProgress(learner).totalStars).toBe(0);
    expect(learner.xp).toBe(0);
  });

  it('performs schema-aware v1 -> v2 upgrade covering seeded tutorial state, zero-evidence completion, ambiguous provenance, and genuine earned stars', () => {
    // 1. Legacy untouched v1 seeded tutorial state -> clean empty learner profile
    const seededV1 = {
      xp: 120,
      streakDays: 1,
      explorerMode: true,
      muted: false,
      concepts: {
        'k-counting-subitizing': {
          completedLenses: ['concrete'],
          explored3D: false,
          explored2D: false,
          stars: 1,
          bestScore: 100,
          attempts: 1,
        },
      },
      unlockedBadges: ['first-spark'],
    };
    const migratedSeed = migrateProgressPayload(seededV1, 'learner');
    expect(migratedSeed.xp).toBe(0);
    expect(summarizeProgress(migratedSeed).totalStars).toBe(0);
    expect(migratedSeed.unlockedBadges).toEqual([]);
    expect(migratedSeed.concepts['k-counting-subitizing']).toBeUndefined();
    expect(arePrerequisitesMet('k-joining-separating', migratedSeed)).toBe(false);

    // 2. Mixed v1 record with:
    //    - seeded tutorial counting entry (stripped)
    //    - zero-evidence completion on g12-integrals-ftc (stars: 1, bestScore: 0 -> downgraded to 0 assessed stars, prior practice)
    //    - ambiguous low-score provenance on k-shapes-spatial (stars: 1, bestScore: 125 -> downgraded to 0 assessed stars, prior practice)
    //    - genuine earned 1★ on g3-fractions-unit (stars: 1, bestScore: 300, attempts: 1 -> preserved as 1 assessed star!)
    //    - genuine earned 3★ on g8-pythagorean-theorem (stars: 3, bestScore: 675, attempts: 2 -> preserved as 3 assessed stars!)
    const mixedV1 = {
      xp: 790,
      streakDays: 3,
      explorerMode: false,
      muted: true,
      concepts: {
        'k-counting-subitizing': {
          completedLenses: ['concrete'],
          explored3D: false,
          explored2D: false,
          stars: 1,
          bestScore: 100,
          attempts: 1,
        },
        'g12-integrals-ftc': {
          completedLenses: [],
          explored3D: false,
          explored2D: false,
          stars: 1,
          bestScore: 0,
          attempts: 1,
          lastPlayedAt: 1796060900000,
        },
        'k-shapes-spatial': {
          completedLenses: ['concrete'],
          explored3D: false,
          explored2D: false,
          stars: 1,
          bestScore: 125,
          attempts: 1,
          lastPlayedAt: 1796060901000,
        },
        'g3-fractions-unit': {
          completedLenses: ['concrete', 'visual'],
          explored3D: true,
          explored2D: false,
          stars: 1,
          bestScore: 300,
          attempts: 1,
          lastPlayedAt: 1796060902000,
        },
        'g8-pythagorean-theorem': {
          completedLenses: ['concrete', 'visual', 'formal'],
          explored3D: true,
          explored2D: true,
          stars: 3,
          bestScore: 675,
          attempts: 2,
          lastPlayedAt: 1796060903000,
        },
      },
      unlockedBadges: ['first-spark', 'perfect-constellation', 'k12-voyager'],
    };

    const migrated = migrateProgressPayload(mixedV1, 'learner');

    // Preferences preserved
    expect(migrated.explorerMode).toBe(false);
    expect(migrated.muted).toBe(true);

    // Seeded tutorial removed
    expect(migrated.concepts['k-counting-subitizing']).toBeUndefined();

    // Zero-evidence completion downgraded to 0 assessed stars & prior practice
    expect(migrated.concepts['g12-integrals-ftc'].assessedStars).toBe(0);
    expect(migrated.concepts['g12-integrals-ftc'].legacyPracticeOnly).toBe(true);
    expect(getConceptAssessedStars(migrated, 'g12-integrals-ftc')).toBe(0);

    // Ambiguous provenance downgraded to 0 assessed stars & prior practice
    expect(migrated.concepts['k-shapes-spatial'].assessedStars).toBe(0);
    expect(migrated.concepts['k-shapes-spatial'].legacyPracticeOnly).toBe(true);

    // Genuine prior achievements preserved!
    expect(getConceptAssessedStars(migrated, 'g3-fractions-unit')).toBe(1);
    expect(migrated.concepts['g3-fractions-unit'].firstMasteryBonusClaimed).toBe(true);
    expect(arePrerequisitesMet('g4-equivalent-fractions', migrated)).toBe(true);

    expect(getConceptAssessedStars(migrated, 'g8-pythagorean-theorem')).toBe(3);
    expect(migrated.concepts['g8-pythagorean-theorem'].firstMasteryBonusClaimed).toBe(true);

    // Summary & badges reflect strictly verified assessed stars (1 + 3 = 4 stars, 2 mastered concepts -> no fake k12-voyager!)
    const summary = summarizeProgress(migrated);
    expect(summary.totalStars).toBe(4);
    expect(summary.masteredCount).toBe(2);
    expect(migrated.unlockedBadges).toContain('first-spark');
    expect(migrated.unlockedBadges).toContain('perfect-constellation');
    expect(migrated.unlockedBadges).not.toContain('k12-voyager');
  });

  it('requires independent builder solve for 3-star maximum', () => {
    const skippedBuilderAllMissions = evaluateAssessedStars({
      builderStatus: 'skipped',
      missionCorrectCount: 3,
      missionTotalCount: 3,
      score: 450,
    });
    expect(skippedBuilderAllMissions.totalCorrect).toBe(3);
    expect(skippedBuilderAllMissions.assessedStars).toBe(2);
  });
});

describe('Assisted vs. Unaided Evidence, Fresh Alternative Challenges & Replay Idempotency', () => {
  it('AC1 & AC2: hinted builder + 3 unaided missions records assisted practice without Independent Full Mastery; fresh item upgrades cleanly without double bonuses', () => {
    const fresh = createEmptyLearnerProgress();

    // 1. Exact repro: Hint Crystal revealed F(2) - F(0) = 8 on g12-integrals-ftc, then 3 unaided missions
    const assistedRun = applyChallengeSubmission(fresh, 'g12-integrals-ftc', {
      attemptId: 'ftc-assisted-1',
      variantKind: 'primary',
      variantLabel: 'Standard Challenge',
      builderStatus: 'correct',
      builderHintUsed: true,
      builderWrongSubmissions: 0,
      builderFirstSubmission: {
        values: { count: 8 },
        passed: true,
        feedbackStatus: 'correct',
        hintExposedBeforeSubmission: true,
      },
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionHintsUsedCount: 0,
      independentMissionCorrectCount: 3,
      missionEvidence: [
        { questionId: 'g12-in-1', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-2', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-3', hintUsed: false, firstOptionIndex: 2, correct: true, independent: true },
      ],
      score: 525,
      independentScore: 450,
      assistedScore: 75,
    });

    expect(assistedRun.evidence.outcome).toBe('assisted_mastery');
    expect(assistedRun.evidence.wasAssisted).toBe(true);
    expect(assistedRun.evidence.builderHintUsed).toBe(true);
    expect(assistedRun.evidence.builderAssisted).toBe(true);
    expect(assistedRun.evidence.builderIndependent).toBe(false);
    expect(assistedRun.evidence.assessedStars).toBe(2);
    expect(assistedRun.evidence.score).toBe(525);
    expect(assistedRun.evidence.independentScore).toBe(450);
    expect(assistedRun.evidence.assistedScore).toBe(75);
    expect(assistedRun.evidence.firstMasteryBonusAwarded).toBe(true);
    expect(assistedRun.evidence.independentFullMasteryBonusAwarded).toBe(false);
    // 30 (first-completion) + 60 (2★) + 90 (round(450*0.2)) = 180 Mastery XP; +15 one-time assisted Practice XP
    expect(assistedRun.evidence.masteryXpAwarded).toBe(180);
    expect(assistedRun.evidence.practiceXpAwarded).toBe(15);
    expect(assistedRun.nextState.masteryXp).toBe(180);
    expect(assistedRun.nextState.practiceXp).toBe(15);
    expect(assistedRun.nextState.xp).toBe(195);
    expect(assistedRun.nextState.concepts['g12-integrals-ftc'].hasIndependentFullMastery).toBe(false);
    expect(assistedRun.nextState.concepts['g12-integrals-ftc'].primaryExposedWithHelp).toBe(true);
    expect(assistedRun.nextState.unlockedBadges).toContain('first-spark');
    expect(assistedRun.nextState.unlockedBadges).not.toContain('perfect-constellation');
    expect(assistedRun.evidence.explanationSummary).toMatch(/Hint Crystal/i);
    expect(assistedRun.evidence.remainingRequirements).toMatch(/Fresh Alternative Challenge/i);

    // Persists faithfully across reload / JSON serialization
    const reloaded = migrateProgressPayload(JSON.parse(JSON.stringify(assistedRun.nextState)), 'learner');
    expect(reloaded.concepts['g12-integrals-ftc'].lastEvidence?.builderHintUsed).toBe(true);
    expect(reloaded.concepts['g12-integrals-ftc'].lastEvidence?.wasAssisted).toBe(true);
    expect(reloaded.concepts['g12-integrals-ftc'].hasIndependentFullMastery).toBe(false);
    expect(reloaded.concepts['g12-integrals-ftc'].primaryExposedWithHelp).toBe(true);

    // 2. Repeating the assisted run awards 0 extra mastery XP and 0 extra practice XP
    const assistedRepeat = applyChallengeSubmission(reloaded, 'g12-integrals-ftc', {
      attemptId: 'ftc-assisted-2',
      variantKind: 'primary',
      builderStatus: 'correct',
      builderHintUsed: true,
      builderWrongSubmissions: 0,
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionHintsUsedCount: 0,
      independentMissionCorrectCount: 3,
      score: 525,
      independentScore: 450,
      assistedScore: 75,
    });
    expect(assistedRepeat.evidence.masteryXpAwarded).toBe(0);
    expect(assistedRepeat.evidence.practiceXpAwarded).toBe(0);
    expect(assistedRepeat.evidence.firstMasteryBonusAwarded).toBe(false);
    expect(assistedRepeat.evidence.independentFullMasteryBonusAwarded).toBe(false);
    expect(assistedRepeat.nextState.xp).toBe(195);

    // 3. Replaying the already-exposed Standard Challenge without opening hints cannot spoof Independent Full Mastery
    const exposedPrimaryReplay = applyChallengeSubmission(assistedRepeat.nextState, 'g12-integrals-ftc', {
      attemptId: 'ftc-primary-replay',
      variantKind: 'primary',
      builderStatus: 'correct',
      builderHintUsed: false,
      builderWrongSubmissions: 0,
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionHintsUsedCount: 0,
      independentMissionCorrectCount: 3,
      score: 675,
      independentScore: 675,
      assistedScore: 0,
    });
    expect(exposedPrimaryReplay.evidence.assessedStars).toBe(2);
    expect(exposedPrimaryReplay.evidence.outcome).toBe('assisted_mastery');
    expect(exposedPrimaryReplay.evidence.independentFullMasteryBonusAwarded).toBe(false);
    expect(exposedPrimaryReplay.evidence.masteryXpAwarded).toBe(0);
    expect(exposedPrimaryReplay.nextState.concepts['g12-integrals-ftc'].hasIndependentFullMastery).toBe(false);

    // 4. Fresh Alternative Challenge solved cleanly unaided earns Independent Full Mastery (+120 incremental Mastery XP -> exact 300 cap)
    const freshUnaided = applyChallengeSubmission(exposedPrimaryReplay.nextState, 'g12-integrals-ftc', {
      attemptId: 'ftc-fresh-clean-1',
      variantKind: 'fresh',
      variantLabel: 'Fresh Alternative Challenge',
      builderStatus: 'correct',
      builderHintUsed: false,
      builderWrongSubmissions: 0,
      builderFirstSubmission: {
        values: { count: 27 },
        passed: true,
        feedbackStatus: 'correct',
        hintExposedBeforeSubmission: false,
      },
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionHintsUsedCount: 0,
      independentMissionCorrectCount: 3,
      score: 675,
      independentScore: 675,
      assistedScore: 0,
    });
    expect(freshUnaided.evidence.outcome).toBe('independent_full_mastery');
    expect(freshUnaided.evidence.assessedStars).toBe(3);
    expect(freshUnaided.evidence.wasAssisted).toBe(false);
    expect(freshUnaided.evidence.firstMasteryBonusAwarded).toBe(false);
    expect(freshUnaided.evidence.independentFullMasteryBonusAwarded).toBe(true);
    // +45 (independent bonus) + 30 (3rd star) + 45 (round((675-450)*0.2)) = 120 Mastery XP
    expect(freshUnaided.evidence.masteryXpAwarded).toBe(120);
    expect(freshUnaided.evidence.practiceXpAwarded).toBe(0);
    expect(freshUnaided.nextState.masteryXp).toBe(MASTERY_REWARDS.MAX_CONCEPT_MASTERY_XP); // 180 + 120 = 300
    expect(freshUnaided.nextState.practiceXp).toBe(15);
    expect(freshUnaided.nextState.xp).toBe(315);
    expect(freshUnaided.nextState.concepts['g12-integrals-ftc'].hasIndependentFullMastery).toBe(true);
    expect(freshUnaided.nextState.unlockedBadges).toContain('perfect-constellation');

    // 5. Repeating the fresh unaided 4/4 run never repeats either bonus
    const freshRepeat = applyChallengeSubmission(freshUnaided.nextState, 'g12-integrals-ftc', {
      attemptId: 'ftc-fresh-clean-2',
      variantKind: 'fresh',
      builderStatus: 'correct',
      builderHintUsed: false,
      builderWrongSubmissions: 0,
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionHintsUsedCount: 0,
      independentMissionCorrectCount: 3,
      score: 675,
      independentScore: 675,
      assistedScore: 0,
    });
    expect(freshRepeat.evidence.firstMasteryBonusAwarded).toBe(false);
    expect(freshRepeat.evidence.independentFullMasteryBonusAwarded).toBe(false);
    expect(freshRepeat.evidence.masteryXpAwarded).toBe(0);
    expect(freshRepeat.evidence.practiceXpAwarded).toBe(0);
    expect(freshRepeat.nextState.masteryXp).toBe(300);
    expect(freshRepeat.nextState.xp).toBe(315);
  });

  it('AC1: mission hint and previously corrected builder persist after reload and withhold Independent Full Mastery', () => {
    const fresh = createEmptyLearnerProgress();

    // Case A: Hint used on 1 mission (clean builder + 2 unaided + 1 hinted mission)
    const missionHinted = applyChallengeSubmission(fresh, 'g12-integrals-ftc', {
      attemptId: 'mission-hint-1',
      variantKind: 'primary',
      builderStatus: 'correct',
      builderHintUsed: false,
      builderWrongSubmissions: 0,
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionHintsUsedCount: 1,
      independentMissionCorrectCount: 2,
      missionEvidence: [
        { questionId: 'g12-in-1', hintUsed: true, firstOptionIndex: 1, correct: true, independent: false },
        { questionId: 'g12-in-2', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-3', hintUsed: false, firstOptionIndex: 2, correct: true, independent: true },
      ],
      score: 475,
      independentScore: 425,
      assistedScore: 50,
    });
    expect(missionHinted.evidence.assessedStars).toBe(2);
    expect(missionHinted.evidence.outcome).toBe('assisted_mastery');
    expect(missionHinted.evidence.wasAssisted).toBe(true);
    expect(missionHinted.evidence.missionHintsUsedCount).toBe(1);
    expect(missionHinted.evidence.independentFullMasteryBonusAwarded).toBe(false);
    expect(missionHinted.evidence.masteryXpAwarded).toBe(30 + 60 + Math.round(425 * 0.2)); // 175
    expect(missionHinted.evidence.practiceXpAwarded).toBe(15);

    const reloadedMission = migrateProgressPayload(
      JSON.parse(JSON.stringify(missionHinted.nextState)),
      'learner'
    );
    expect(reloadedMission.concepts['g12-integrals-ftc'].lastEvidence?.missionHintsUsedCount).toBe(1);
    expect(reloadedMission.concepts['g12-integrals-ftc'].lastEvidence?.missionEvidence[0]?.hintUsed).toBe(true);
    expect(reloadedMission.concepts['g12-integrals-ftc'].hasIndependentFullMastery).toBe(false);

    // Case B: Builder corrected after 2 prior wrong checks (1/6 -> 2/3 -> 4/6), 0 hints
    const correctedBuilder = applyChallengeSubmission(fresh, 'g4-equivalent-fractions', {
      attemptId: 'builder-corrected-1',
      variantKind: 'primary',
      builderStatus: 'correct',
      builderHintUsed: false,
      builderWrongSubmissions: 2,
      builderFirstSubmission: {
        values: { num: 1, den: 6 },
        passed: false,
        feedbackStatus: 'incorrect_value',
        hintExposedBeforeSubmission: false,
      },
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionHintsUsedCount: 0,
      independentMissionCorrectCount: 3,
      score: 525,
      independentScore: 450,
      assistedScore: 75,
    });
    expect(correctedBuilder.evidence.assessedStars).toBe(2);
    expect(correctedBuilder.evidence.outcome).toBe('assisted_mastery');
    expect(correctedBuilder.evidence.builderAssisted).toBe(true);
    expect(correctedBuilder.evidence.builderWrongSubmissions).toBe(2);
    expect(correctedBuilder.evidence.builderFirstSubmission?.values).toEqual({ num: 1, den: 6 });
    expect(correctedBuilder.evidence.explanationSummary).toMatch(/2 prior corrections/i);
    expect(correctedBuilder.nextState.unlockedBadges).not.toContain('perfect-constellation');

    const reloadedCorrected = migrateProgressPayload(
      JSON.parse(JSON.stringify(correctedBuilder.nextState)),
      'learner'
    );
    expect(reloadedCorrected.concepts['g4-equivalent-fractions'].lastEvidence?.builderWrongSubmissions).toBe(2);
    expect(
      reloadedCorrected.concepts['g4-equivalent-fractions'].lastEvidence?.builderFirstSubmission?.values
    ).toEqual({ num: 1, den: 6 });
  });

  it('all-assisted run (0 independent items) earns 0 mastery stars, 0 mastery XP, practice XP only, and keeps Campaign gates closed', () => {
    const fresh = createEmptyLearnerProgress();
    const allAssisted = applyChallengeSubmission(fresh, 'k-counting-subitizing', {
      attemptId: 'all-assisted-1',
      variantKind: 'primary',
      builderStatus: 'correct',
      builderHintUsed: true,
      builderWrongSubmissions: 0,
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionHintsUsedCount: 3,
      independentMissionCorrectCount: 0,
      score: 225,
      independentScore: 0,
      assistedScore: 225,
    });

    expect(allAssisted.evidence.outcome).toBe('assisted_practice');
    expect(allAssisted.evidence.assessedStars).toBe(0);
    expect(allAssisted.evidence.masteryXpAwarded).toBe(0);
    expect(allAssisted.evidence.practiceXpAwarded).toBe(MASTERY_REWARDS.ASSISTED_PRACTICE_XP);
    expect(allAssisted.nextState.masteryXp).toBe(0);
    expect(allAssisted.nextState.unlockedBadges).toEqual([]);
    expect(arePrerequisitesMet('k-joining-separating', allAssisted.nextState)).toBe(false);
  });

  it('generates distinct, valid fresh alternative challenges for every K-12 concept', () => {
    const calcFresh = resolveChallengeSet(CONCEPT_BY_ID['g12-integrals-ftc'], 'fresh');
    expect(calcFresh.variantKind).toBe('fresh');
    expect(calcFresh.builderTask.targets.count).toBe(27);
    expect(calcFresh.builderTask.targets.count).not.toBe(
      CONCEPT_BY_ID['g12-integrals-ftc'].challenge.builderTask.targets.count
    );
    expect(calcFresh.questions).toHaveLength(3);

    const fracFresh = resolveChallengeSet(CONCEPT_BY_ID['g4-equivalent-fractions'], 'fresh');
    expect(fracFresh.builderTask.targets).toEqual({ num: 6, den: 8 });
    const fracEval = evaluateFractionSubmission({
      num: 6,
      den: 8,
      targetNum: fracFresh.builderTask.targets.num,
      targetDen: fracFresh.builderTask.targets.den,
      sourceFraction: fracFresh.builderTask.sourceFraction,
      successNote: fracFresh.builderTask.successNote,
    });
    expect(fracEval.passed).toBe(true);

    // Every single concept in the 39-topic K-12 curriculum produces a valid distinct fresh challenge
    for (const concept of ALL_CONCEPTS) {
      const freshSet = resolveChallengeSet(concept, 'fresh');
      expect(freshSet.variantKind).toBe('fresh');
      expect(freshSet.questions).toHaveLength(concept.challenge.questions.length);
      expect(freshSet.builderTask.targets).not.toEqual(concept.challenge.builderTask.targets);
      for (const q of freshSet.questions) {
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(q.options.length);
      }
    }
  });
});

describe('Pre-Submission Durable Item Evidence, Used-Alternative Classification & Legacy Provenance', () => {
  it('AC1: builder Hint Crystal persisted before submit survives reload and produces exact 525 / 2★ / +180 Mastery / +15 Practice even from a fresh attemptId claiming clean input', () => {
    const fresh = createEmptyLearnerProgress();

    // 1. Click Hint Crystal before checking or claiming anything
    const afterHint = applyBuilderHintExposed(fresh, 'g12-integrals-ftc', 'primary', 1796100000000);
    expect(afterHint.xp).toBe(0);
    expect(summarizeProgress(afterHint).totalStars).toBe(0);
    expect(summarizeProgress(afterHint).totalAttempts).toBe(0);
    expect(afterHint.unlockedBadges).toEqual([]);

    const bKey = makeBuilderItemKey('learner', 'g12-integrals-ftc', 'primary');
    expect(afterHint.concepts['g12-integrals-ftc'].itemEvidence?.[bKey]?.hintExposed).toBe(true);

    // 2. Refresh / JSON reload before checking or claiming
    const reloaded = migrateProgressPayload(JSON.parse(JSON.stringify(afterHint)), 'learner');
    const primaryHist = summarizeVariantItemHistory(reloaded, 'g12-integrals-ftc', 'primary');
    const freshHist = summarizeVariantItemHistory(reloaded, 'g12-integrals-ftc', 'fresh');
    expect(primaryHist.builderHintExposed).toBe(true);
    expect(primaryHist.hasAnyAssistance).toBe(true);
    // Distinct fresh alternative remains completely clean!
    expect(freshHist.hasAnyAssistance).toBe(false);

    // 3. Submit a brand-new attemptId (even if a stale tab passed builderHintUsed: false & score: 675!)
    const submitted = applyChallengeSubmission(reloaded, 'g12-integrals-ftc', {
      attemptId: 'post-refresh-new-attempt',
      variantKind: 'primary',
      builderStatus: 'correct',
      builderHintUsed: false,
      builderWrongSubmissions: 0,
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionHintsUsedCount: 0,
      independentMissionCorrectCount: 3,
      missionEvidence: [
        { questionId: 'g12-in-1', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-2', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-3', hintUsed: false, firstOptionIndex: 2, correct: true, independent: true },
      ],
      score: 675,
      independentScore: 675,
      assistedScore: 0,
    });

    expect(submitted.evidence.outcome).toBe('assisted_mastery');
    expect(submitted.evidence.builderHintUsed).toBe(true);
    expect(submitted.evidence.score).toBe(525);
    expect(submitted.evidence.independentScore).toBe(450);
    expect(submitted.evidence.assistedScore).toBe(75);
    expect(submitted.evidence.assessedStars).toBe(2);
    expect(submitted.evidence.masteryXpAwarded).toBe(180);
    expect(submitted.evidence.practiceXpAwarded).toBe(15);
    expect(submitted.evidence.independentFullMasteryBonusAwarded).toBe(false);
    expect(submitted.nextState.xp).toBe(195);
    expect(submitted.nextState.unlockedBadges).not.toContain('perfect-constellation');

    // 4. Clean 27-unit Fresh Alternative Challenge still earns the remaining +120 Mastery XP once
    const freshUpgrade = applyChallengeSubmission(submitted.nextState, 'g12-integrals-ftc', {
      attemptId: 'fresh-alt-clean-1',
      variantKind: 'fresh',
      builderStatus: 'correct',
      builderHintUsed: false,
      builderWrongSubmissions: 0,
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionHintsUsedCount: 0,
      independentMissionCorrectCount: 3,
      missionEvidence: [
        { questionId: 'g12-in-fresh-1', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-fresh-2', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-fresh-3', hintUsed: false, firstOptionIndex: 2, correct: true, independent: true },
      ],
      score: 675,
      independentScore: 675,
      assistedScore: 0,
    });
    expect(freshUpgrade.evidence.outcome).toBe('independent_full_mastery');
    expect(freshUpgrade.evidence.assessedStars).toBe(3);
    expect(freshUpgrade.evidence.score).toBe(675);
    expect(freshUpgrade.evidence.masteryXpAwarded).toBe(120);
    expect(freshUpgrade.evidence.practiceXpAwarded).toBe(0);
    expect(freshUpgrade.nextState.masteryXp).toBe(300);
    expect(freshUpgrade.nextState.xp).toBe(315);
    expect(freshUpgrade.nextState.unlockedBadges).toContain('perfect-constellation');
  });

  it('AC2: pre-submission wrong builder check, mission hint, and wrong mission submission survive reload and classify the final submission accurately', () => {
    const fresh = createEmptyLearnerProgress();

    // Builder wrong check (count: 5) persisted before reload
    const afterWrongBuilder = applyBuilderCheckRecorded(
      fresh,
      'g12-integrals-ftc',
      'primary',
      {
        values: { count: 5 },
        passed: false,
        feedbackStatus: 'incorrect',
        hintExposedBeforeSubmission: false,
      },
      1796100001000
    );
    const reloadedBuilder = migrateProgressPayload(
      JSON.parse(JSON.stringify(afterWrongBuilder)),
      'learner'
    );
    const builderSubmit = applyChallengeSubmission(reloadedBuilder, 'g12-integrals-ftc', {
      attemptId: 'after-wrong-builder-refresh',
      variantKind: 'primary',
      builderStatus: 'correct',
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionEvidence: [
        { questionId: 'g12-in-1', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-2', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-3', hintUsed: false, firstOptionIndex: 2, correct: true, independent: true },
      ],
      score: 675,
    });
    expect(builderSubmit.evidence.outcome).toBe('assisted_mastery');
    expect(builderSubmit.evidence.builderWrongSubmissions).toBe(1);
    expect(builderSubmit.evidence.builderFirstSubmission?.values).toEqual({ count: 5 });
    expect(builderSubmit.evidence.score).toBe(525);
    expect(builderSubmit.evidence.assessedStars).toBe(2);
    expect(builderSubmit.evidence.masteryXpAwarded).toBe(180);

    // Mission hint persisted before reload
    const afterMissionHint = applyMissionHintExposed(
      fresh,
      'g12-integrals-ftc',
      'primary',
      'g12-in-1',
      1796100002000
    );
    const mKey = makeMissionItemKey('learner', 'g12-integrals-ftc', 'primary', 'g12-in-1');
    expect(afterMissionHint.concepts['g12-integrals-ftc'].itemEvidence?.[mKey]?.hintExposed).toBe(
      true
    );
    const reloadedMission = migrateProgressPayload(
      JSON.parse(JSON.stringify(afterMissionHint)),
      'learner'
    );
    const missionSubmit = applyChallengeSubmission(reloadedMission, 'g12-integrals-ftc', {
      attemptId: 'after-mission-hint-refresh',
      variantKind: 'primary',
      builderStatus: 'correct',
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionEvidence: [
        { questionId: 'g12-in-1', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-2', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-3', hintUsed: false, firstOptionIndex: 2, correct: true, independent: true },
      ],
      score: 675,
    });
    expect(missionSubmit.evidence.outcome).toBe('assisted_mastery');
    expect(missionSubmit.evidence.missionHintsUsedCount).toBe(1);
    expect(missionSubmit.evidence.score).toBe(475);
    expect(missionSubmit.evidence.independentScore).toBe(425);
    expect(missionSubmit.evidence.assistedScore).toBe(50);
    expect(missionSubmit.evidence.assessedStars).toBe(2);
    expect(missionSubmit.evidence.masteryXpAwarded).toBe(175);

    // Mission wrong first submission persisted before reload prevents clean 3★ on replay
    const afterMissionWrong = applyMissionSubmissionRecorded(
      fresh,
      'g12-integrals-ftc',
      'primary',
      'g12-in-1',
      {
        optionIndex: 0,
        correct: false,
        hintExposedBeforeSubmission: false,
        recordedAt: 1796100003000,
      }
    );
    const reloadedWrongMission = migrateProgressPayload(
      JSON.parse(JSON.stringify(afterMissionWrong)),
      'learner'
    );
    const wrongMissionReplay = applyChallengeSubmission(reloadedWrongMission, 'g12-integrals-ftc', {
      attemptId: 'after-mission-wrong-refresh',
      variantKind: 'primary',
      builderStatus: 'correct',
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionEvidence: [
        { questionId: 'g12-in-1', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-2', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-3', hintUsed: false, firstOptionIndex: 2, correct: true, independent: true },
      ],
      score: 675,
    });
    expect(wrongMissionReplay.evidence.outcome).toBe('assisted_mastery');
    expect(wrongMissionReplay.evidence.missionPreviouslyWrongCount).toBe(1);
    expect(wrongMissionReplay.evidence.assessedStars).toBe(2);
    expect(wrongMissionReplay.evidence.score).toBe(475);
  });

  it('classifies a used Fresh Alternative Challenge strictly by its own durable history and isolates Demo vs. Learner item evidence', () => {
    const learner = createEmptyLearnerProgress();

    // Assist the fresh alternative itself, reload, and submit
    const freshAssisted = applyBuilderHintExposed(learner, 'g12-integrals-ftc', 'fresh', 1796100004000);
    const reloadedFresh = migrateProgressPayload(JSON.parse(JSON.stringify(freshAssisted)), 'learner');
    expect(summarizeVariantItemHistory(reloadedFresh, 'g12-integrals-ftc', 'fresh').hasAnyAssistance).toBe(
      true
    );
    expect(summarizeVariantItemHistory(reloadedFresh, 'g12-integrals-ftc', 'primary').hasAnyAssistance).toBe(
      false
    );

    const freshSubmit = applyChallengeSubmission(reloadedFresh, 'g12-integrals-ftc', {
      attemptId: 'used-fresh-assisted',
      variantKind: 'fresh',
      builderStatus: 'correct',
      missionCorrectCount: 3,
      missionTotalCount: 3,
      missionEvidence: [
        { questionId: 'g12-in-fresh-1', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-fresh-2', hintUsed: false, firstOptionIndex: 1, correct: true, independent: true },
        { questionId: 'g12-in-fresh-3', hintUsed: false, firstOptionIndex: 2, correct: true, independent: true },
      ],
      score: 675,
    });
    expect(freshSubmit.evidence.outcome).toBe('assisted_mastery');
    expect(freshSubmit.evidence.assessedStars).toBe(2);
    expect(freshSubmit.evidence.score).toBe(525);
    expect(freshSubmit.nextState.concepts['g12-integrals-ftc'].hasIndependentFullMastery).toBe(false);

    // Demo profile hint never contaminates Learner profile
    const demo = createDemoShowcaseProgress();
    const demoHinted = applyBuilderHintExposed(demo, 'g12-integrals-ftc', 'primary');
    expect(summarizeVariantItemHistory(demoHinted, 'g12-integrals-ftc', 'primary').builderHintExposed).toBe(
      true
    );
    expect(summarizeVariantItemHistory(learner, 'g12-integrals-ftc', 'primary').builderHintExposed).toBe(
      false
    );
  });

  it('preserves prior awards on older v2 saves without item ledgers and labels unknown older provenance accurately', () => {
    const olderV2WithoutLedger = {
      schemaVersion: 2,
      profileMode: 'learner',
      xp: 300,
      practiceXp: 0,
      masteryXp: 300,
      streakDays: 1,
      explorerMode: true,
      muted: false,
      selectedStageFilter: 'all',
      selectedDomainFilter: 'all',
      concepts: {
        'g8-pythagorean-theorem': {
          completedLenses: ['concrete'],
          explored3D: false,
          explored2D: false,
          stars: 3,
          assessedStars: 3,
          bestScore: 675,
          attempts: 1,
          assessedAttempts: 1,
          practiceCompletions: 0,
          firstMasteryBonusClaimed: true,
          practiceRewardClaimed: false,
          highestRewardedStars: 3,
          highestRewardedScore: 675,
          lastPlayedAt: 1796050000000,
        },
      },
      unlockedBadges: ['first-spark', 'perfect-constellation'],
    };

    const migrated = migrateProgressPayload(olderV2WithoutLedger, 'learner');
    expect(migrated.masteryXp).toBe(300);
    expect(getConceptAssessedStars(migrated, 'g8-pythagorean-theorem')).toBe(3);
    expect(migrated.concepts['g8-pythagorean-theorem'].hasIndependentFullMastery).toBe(true);
    expect(migrated.concepts['g8-pythagorean-theorem'].provenance).toBe(
      'legacy_v2_without_item_ledger'
    );
    expect(migrated.unlockedBadges).toContain('perfect-constellation');
  });
});
