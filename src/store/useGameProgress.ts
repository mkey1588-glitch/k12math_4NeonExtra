import { useState, useEffect, useCallback, useMemo } from 'react';
import type {
  ChallengeEvidenceInput,
  ChallengeEvidenceRecord,
  CognitiveStageId,
  ExplanationLens,
  GameProgressState,
  MathDomainId,
  ProfileMode,
} from '../types/curriculum';
import { soundEngine } from '../audio/soundEngine';
import {
  ACTIVE_PROFILE_KEY,
  DEMO_STORAGE_KEY_V2,
  LEARNER_STORAGE_KEY_V2,
  LEGACY_STORAGE_KEY_V1,
  applyChallengeSubmission,
  applyLabExplored,
  applyLensExplored,
  createDemoShowcaseProgress,
  createEmptyLearnerProgress,
  migrateProgressPayload,
  summarizeProgress,
} from '../domain/progressEngine';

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

function persistProfileProgress(state: GameProgressState) {
  try {
    const key = state.profileMode === 'demo' ? DEMO_STORAGE_KEY_V2 : LEARNER_STORAGE_KEY_V2;
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem(ACTIVE_PROFILE_KEY, state.profileMode);
  } catch {
    // Ignore storage quota errors
  }
}

export function useGameProgress() {
  const [progress, setProgress] = useState<GameProgressState>(() => {
    const mode = readStoredProfileMode();
    return loadProfileProgress(mode);
  });

  useEffect(() => {
    soundEngine.setMuted(progress.muted);
    persistProfileProgress(progress);
  }, [progress]);

  const markLensExplored = useCallback((conceptId: string, lens: ExplanationLens) => {
    setProgress((prev) => {
      const next = applyLensExplored(prev, conceptId, lens);
      if (next !== prev) persistProfileProgress(next);
      return next;
    });
  }, []);

  const markLabExplored = useCallback((conceptId: string, kind: '3d' | '2d') => {
    setProgress((prev) => {
      const next = applyLabExplored(prev, conceptId, kind);
      if (next !== prev) persistProfileProgress(next);
      return next;
    });
  }, []);

  const recordChallengeEvidence = useCallback(
    (conceptId: string, input: ChallengeEvidenceInput): ChallengeEvidenceRecord => {
      const preview = applyChallengeSubmission(progress, conceptId, input);
      setProgress((prev) => {
        const res = applyChallengeSubmission(prev, conceptId, input);
        persistProfileProgress(res.nextState);
        return res.nextState;
      });
      return preview.evidence;
    },
    [progress]
  );

  const switchProfileMode = useCallback((targetMode: ProfileMode) => {
    soundEngine.playTick();
    setProgress((prev) => {
      if (prev.profileMode === targetMode) return prev;
      persistProfileProgress(prev);
      const loaded = loadProfileProgress(targetMode);
      persistProfileProgress(loaded);
      return loaded;
    });
  }, []);

  const resetDemoProfile = useCallback(() => {
    soundEngine.playTick();
    const freshDemo = createDemoShowcaseProgress();
    try {
      localStorage.setItem(DEMO_STORAGE_KEY_V2, JSON.stringify(freshDemo));
    } catch {
      // Ignore
    }
    setProgress((prev) => (prev.profileMode === 'demo' ? freshDemo : prev));
  }, []);

  const toggleExplorerMode = useCallback(() => {
    soundEngine.playTick();
    setProgress((prev) => ({ ...prev, explorerMode: !prev.explorerMode }));
  }, []);

  const toggleMuted = useCallback(() => {
    setProgress((prev) => {
      const next = !prev.muted;
      soundEngine.setMuted(next);
      return { ...prev, muted: next };
    });
  }, []);

  const setStageFilter = useCallback((stage: CognitiveStageId | 'all') => {
    soundEngine.playTick();
    setProgress((prev) => ({ ...prev, selectedStageFilter: stage }));
  }, []);

  const setDomainFilter = useCallback((domain: MathDomainId | 'all') => {
    soundEngine.playTick();
    setProgress((prev) => ({ ...prev, selectedDomainFilter: domain }));
  }, []);

  const summary = useMemo(() => summarizeProgress(progress), [progress]);

  return {
    progress,
    totalStars: summary.totalStars,
    masteredCount: summary.masteredCount,
    totalAttempts: summary.totalAttempts,
    practiceOnlyCount: summary.practiceOnlyCount,
    markLensExplored,
    markLabExplored,
    recordChallengeEvidence,
    switchProfileMode,
    resetDemoProfile,
    toggleExplorerMode,
    toggleMuted,
    setStageFilter,
    setDomainFilter,
  };
}
