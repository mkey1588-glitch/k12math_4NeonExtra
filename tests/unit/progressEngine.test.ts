import { describe, expect, it } from 'vitest';
import {
  MASTERY_REWARDS,
  applyChallengeSubmission,
  createDemoShowcaseProgress,
  createEmptyLearnerProgress,
  evaluateAssessedStars,
  getConceptAssessedStars,
  migrateProgressPayload,
  summarizeProgress,
} from '../../src/domain/progressEngine';
import {
  arePrerequisitesMet,
  getRecommendedNextConcepts,
  isConceptUnlocked,
} from '../../src/data/curriculumIndex';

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
    expect(mid.evidence.masteryXpAwarded).toBe(45 + 40 + Math.round(275 * 0.2)); // 45 + 40 + 55 = 140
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
    expect(midRepeat.evidence.masteryXpAwarded).toBe(0);
    expect(midRepeat.nextState.masteryXp).toBe(140);

    // Upgrading from intermediate (275, 1★) to max (675, 3★) pays ONLY incremental delta up to exact 300 cap
    const upgrade = applyChallengeSubmission(midRepeat.nextState, 'k-counting-subitizing', {
      attemptId: 'mid-to-max',
      builderStatus: 'correct',
      missionCorrectCount: 3,
      missionTotalCount: 3,
      score: 675,
    });
    expect(upgrade.evidence.assessedStars).toBe(3);
    expect(upgrade.evidence.firstMasteryBonusAwarded).toBe(false);
    expect(upgrade.evidence.masteryXpAwarded).toBe(2 * 40 + Math.round((675 - 275) * 0.2)); // 80 + 80 = 160
    expect(upgrade.nextState.masteryXp).toBe(MASTERY_REWARDS.MAX_CONCEPT_MASTERY_XP); // 140 + 160 = 300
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
