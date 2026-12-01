import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type {
  BuilderSubmissionSnapshot,
  ChallengeEvidenceInput,
  ChallengeEvidenceRecord,
  ChallengeVariantKind,
  CognitiveStageId,
  ExplanationLens,
  GameProgressState,
  MathDomainId,
  MissionSubmissionSnapshot,
  ProfileMode,
} from '../types/curriculum';
import { soundEngine } from '../audio/soundEngine';
import {
  ACTIVE_PROFILE_KEY,
  DEMO_STORAGE_KEY_V2,
  LEARNER_STORAGE_KEY_V2,
  LEGACY_STORAGE_KEY_V1,
  applyBuilderCheckRecorded,
  applyBuilderHintExposed,
  applyChallengeSubmission,
  applyLabExplored,
  applyLensExplored,
  applyMissionHintExposed,
  applyMissionSubmissionRecorded,
  createDemoShowcaseProgress,
  createEmptyLearnerProgress,
  migrateProgressPayload,
  summarizeProgress,
} from '../domain/progressEngine';

function getStorageKeyForProfile(profileMode: ProfileMode): string {
  return profileMode === 'demo' ? DEMO_STORAGE_KEY_V2 : LEARNER_STORAGE_KEY_V2;
}

function readStoredProfileMode(): ProfileMode {
  try {
    const saved = localStorage.getItem(ACTIVE_PROFILE_KEY);
    return saved === 'demo' ? 'demo' : 'learner';
  } catch {
    return 'learner';
  }
}

export function loadProfileProgress(profileMode: ProfileMode): GameProgressState {
  try {
    if (profileMode === 'demo') {
      const rawDemo = localStorage.getItem(DEMO_STORAGE_KEY_V2);
      if (!rawDemo) return createDemoShowcaseProgress();
      return migrateProgressPayload(JSON.parse(rawDemo), 'demo');
    }

    // Normal learner profile: check v2 first
    const rawV2 = localStorage.getItem(LEARNER_STORAGE_KEY_V2);
    if (rawV2) {
      return migrateProgressPayload(JSON.parse(rawV2), 'learner');
    }

    // Schema-aware upgrade from legacy v1 storage if present
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (rawV1) {
      const upgraded = migrateProgressPayload(JSON.parse(rawV1), 'learner');
      localStorage.setItem(LEARNER_STORAGE_KEY_V2, JSON.stringify(upgraded));
      return upgraded;
    }

    // Brand-new genuine learner starts with an empty zeroed record
    return createEmptyLearnerProgress();
  } catch {
    return profileMode === 'demo' ? createDemoShowcaseProgress() : createEmptyLearnerProgress();
  }
}

function readLatestForProfile(fallback: GameProgressState): GameProgressState {
  try {
    const key = getStorageKeyForProfile(fallback.profileMode);
    const raw = localStorage.getItem(key);
    if (raw) {
      const loaded = migrateProgressPayload(JSON.parse(raw), fallback.profileMode);
      return {
        ...loaded,
        selectedStageFilter: fallback.selectedStageFilter,
        selectedDomainFilter: fallback.selectedDomainFilter,
      };
    }
    if (fallback.profileMode === 'learner') {
      const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY_V1);
      if (rawV1) {
        const upgraded = migrateProgressPayload(JSON.parse(rawV1), 'learner');
        localStorage.setItem(LEARNER_STORAGE_KEY_V2, JSON.stringify(upgraded));
        return upgraded;
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function persistProfileProgress(state: GameProgressState, updateActiveKey = false) {
  try {
    const key = getStorageKeyForProfile(state.profileMode);
    localStorage.setItem(key, JSON.stringify(state));
    if (updateActiveKey) {
      localStorage.setItem(ACTIVE_PROFILE_KEY, state.profileMode);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function useGameProgress() {
  const [progress, setProgress] = useState<GameProgressState>(() => {
    const mode = readStoredProfileMode();
    return loadProfileProgress(mode);
  });

  const progressRef = useRef<GameProgressState>(progress);
  progressRef.current = progress;

  useEffect(() => {
    soundEngine.setMuted(progress.muted);
  }, [progress.muted]);

  // Real-time cross-tab synchronization: inherit hints, checks, and claimed rewards written by other tabs immediately
  useEffect(() => {
    const syncFromStorage = () => {
      const current = progressRef.current;
      const latest = readLatestForProfile(current);
      if (JSON.stringify(latest) !== JSON.stringify(current)) {
        progressRef.current = latest;
        setProgress(latest);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      const expectedKey = getStorageKeyForProfile(progressRef.current.profileMode);
      if (e.key === null || e.key === expectedKey) {
        syncFromStorage();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncFromStorage();
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', syncFromStorage);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', syncFromStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  /**
   * Synchronous read-modify-write against the active profile's isolated localStorage key
   * so concurrent tabs never overwrite each other's item evidence or double-award bonuses.
   */
  const commitMutation = useCallback(
    (updater: (latest: GameProgressState) => GameProgressState) => {
      const latest = readLatestForProfile(progressRef.current);
      const next = updater(latest);
      if (next !== latest) {
        persistProfileProgress(next);
        progressRef.current = next;
        setProgress(next);
      } else if (JSON.stringify(latest) !== JSON.stringify(progressRef.current)) {
        progressRef.current = latest;
        setProgress(latest);
      }
    },
    []
  );

  const markLensExplored = useCallback(
    (conceptId: string, lens: ExplanationLens) => {
      commitMutation((latest) => applyLensExplored(latest, conceptId, lens));
    },
    [commitMutation]
  );

  const markLabExplored = useCallback(
    (conceptId: string, kind: '3d' | '2d') => {
      commitMutation((latest) => applyLabExplored(latest, conceptId, kind));
    },
    [commitMutation]
  );

  const recordBuilderHint = useCallback(
    (conceptId: string, variantKind: ChallengeVariantKind) => {
      commitMutation((latest) => applyBuilderHintExposed(latest, conceptId, variantKind));
    },
    [commitMutation]
  );

  const recordBuilderCheck = useCallback(
    (
      conceptId: string,
      variantKind: ChallengeVariantKind,
      snapshot: BuilderSubmissionSnapshot
    ) => {
      commitMutation((latest) =>
        applyBuilderCheckRecorded(latest, conceptId, variantKind, snapshot)
      );
    },
    [commitMutation]
  );

  const recordMissionHint = useCallback(
    (conceptId: string, variantKind: ChallengeVariantKind, questionId: string) => {
      commitMutation((latest) =>
        applyMissionHintExposed(latest, conceptId, variantKind, questionId)
      );
    },
    [commitMutation]
  );

  const recordMissionSubmission = useCallback(
    (
      conceptId: string,
      variantKind: ChallengeVariantKind,
      questionId: string,
      submission: MissionSubmissionSnapshot
    ) => {
      commitMutation((latest) =>
        applyMissionSubmissionRecorded(latest, conceptId, variantKind, questionId, submission)
      );
    },
    [commitMutation]
  );

  const recordChallengeEvidence = useCallback(
    (conceptId: string, input: ChallengeEvidenceInput): ChallengeEvidenceRecord => {
      const latest = readLatestForProfile(progressRef.current);
      const res = applyChallengeSubmission(latest, conceptId, input);
      persistProfileProgress(res.nextState);
      progressRef.current = res.nextState;
      setProgress(res.nextState);
      return res.evidence;
    },
    []
  );

  const switchProfileMode = useCallback((targetMode: ProfileMode) => {
    soundEngine.playTick();
    if (progressRef.current.profileMode === targetMode) return;
    const loaded = loadProfileProgress(targetMode);
    persistProfileProgress(loaded, true);
    progressRef.current = loaded;
    setProgress(loaded);
  }, []);

  const resetDemoProfile = useCallback(() => {
    soundEngine.playTick();
    const freshDemo = createDemoShowcaseProgress();
    persistProfileProgress(freshDemo, progressRef.current.profileMode === 'demo');
    if (progressRef.current.profileMode === 'demo') {
      progressRef.current = freshDemo;
      setProgress(freshDemo);
    }
  }, []);

  const toggleExplorerMode = useCallback(() => {
    soundEngine.playTick();
    commitMutation((latest) => ({ ...latest, explorerMode: !latest.explorerMode }));
  }, [commitMutation]);

  const toggleMuted = useCallback(() => {
    commitMutation((latest) => {
      const next = !latest.muted;
      soundEngine.setMuted(next);
      return { ...latest, muted: next };
    });
  }, [commitMutation]);

  const setStageFilter = useCallback(
    (stage: CognitiveStageId | 'all') => {
      soundEngine.playTick();
      setProgress((prev) => {
        const next = { ...prev, selectedStageFilter: stage };
        progressRef.current = next;
        return next;
      });
    },
    []
  );

  const setDomainFilter = useCallback(
    (domain: MathDomainId | 'all') => {
      soundEngine.playTick();
      setProgress((prev) => {
        const next = { ...prev, selectedDomainFilter: domain };
        progressRef.current = next;
        return next;
      });
    },
    []
  );

  const summary = useMemo(() => summarizeProgress(progress), [progress]);

  return {
    progress,
    totalStars: summary.totalStars,
    masteredCount: summary.masteredCount,
    totalAttempts: summary.totalAttempts,
    practiceOnlyCount: summary.practiceOnlyCount,
    markLensExplored,
    markLabExplored,
    recordBuilderHint,
    recordBuilderCheck,
    recordMissionHint,
    recordMissionSubmission,
    recordChallengeEvidence,
    switchProfileMode,
    resetDemoProfile,
    toggleExplorerMode,
    toggleMuted,
    setStageFilter,
    setDomainFilter,
  };
}
