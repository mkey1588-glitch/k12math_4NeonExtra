import { useState, useEffect, useCallback } from 'react';
import type {
  CognitiveStageId,
  ExplanationLens,
  GameProgressState,
  MathDomainId,
} from '../types/curriculum';
import { soundEngine } from '../audio/soundEngine';

const STORAGE_KEY = 'lumina_k12_math_progress_v1';

const DEFAULT_PROGRESS: GameProgressState = {
  xp: 120,
  streakDays: 1,
  explorerMode: true, // Default ON so learners/educators can explore any K-12 star immediately or switch to Campaign Progression!
  muted: false,
  selectedStageFilter: 'all',
  selectedDomainFilter: 'all',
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

function loadInitial(): GameProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<GameProgressState>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      concepts: { ...DEFAULT_PROGRESS.concepts, ...(parsed.concepts ?? {}) },
      unlockedBadges: parsed.unlockedBadges ?? DEFAULT_PROGRESS.unlockedBadges,
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function useGameProgress() {
  const [progress, setProgress] = useState<GameProgressState>(loadInitial);

  useEffect(() => {
    soundEngine.setMuted(progress.muted);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [progress]);

  const markLensExplored = useCallback((conceptId: string, lens: ExplanationLens) => {
    setProgress((prev) => {
      const existing = prev.concepts[conceptId] ?? {
        completedLenses: [],
        explored3D: false,
        explored2D: false,
        stars: 0,
        bestScore: 0,
        attempts: 0,
      };
      if (existing.completedLenses.includes(lens)) return prev;
      const updatedLenses = [...existing.completedLenses, lens];
      const badges = new Set(prev.unlockedBadges);
      if (updatedLenses.length === 3) badges.add('multi-lens-thinker');
      return {
        ...prev,
        xp: prev.xp + 20,
        unlockedBadges: Array.from(badges),
        concepts: {
          ...prev.concepts,
          [conceptId]: {
            ...existing,
            completedLenses: updatedLenses,
            lastPlayedAt: Date.now(),
          },
        },
      };
    });
  }, []);

  const markLabExplored = useCallback((conceptId: string, kind: '3d' | '2d') => {
    setProgress((prev) => {
      const existing = prev.concepts[conceptId] ?? {
        completedLenses: [],
        explored3D: false,
        explored2D: false,
        stars: 0,
        bestScore: 0,
        attempts: 0,
      };
      if (kind === '3d' && existing.explored3D) return prev;
      if (kind === '2d' && existing.explored2D) return prev;
      const badges = new Set(prev.unlockedBadges);
      if (kind === '3d') badges.add('spatial-sculptor');
      if (kind === '2d') badges.add('motion-watcher');
      return {
        ...prev,
        xp: prev.xp + 25,
        unlockedBadges: Array.from(badges),
        concepts: {
          ...prev.concepts,
          [conceptId]: {
            ...existing,
            explored3D: kind === '3d' ? true : existing.explored3D,
            explored2D: kind === '2d' ? true : existing.explored2D,
            lastPlayedAt: Date.now(),
          },
        },
      };
    });
  }, []);

  const recordChallengeResult = useCallback(
    (conceptId: string, earnedStars: number, score: number) => {
      setProgress((prev) => {
        const existing = prev.concepts[conceptId] ?? {
          completedLenses: [],
          explored3D: false,
          explored2D: false,
          stars: 0,
          bestScore: 0,
          attempts: 0,
        };
        const newStars = Math.max(existing.stars, earnedStars);
        const starDelta = Math.max(0, newStars - existing.stars);
        const xpGain = 45 + starDelta * 40 + Math.round(score * 0.25);

        const nextConcepts = {
          ...prev.concepts,
          [conceptId]: {
            ...existing,
            stars: newStars,
            bestScore: Math.max(existing.bestScore, score),
            attempts: existing.attempts + 1,
            lastPlayedAt: Date.now(),
          },
        };

        const badges = new Set(prev.unlockedBadges);
        if (earnedStars === 3) badges.add('perfect-constellation');
        const totalMastered = Object.values(nextConcepts).filter((c) => c.stars >= 1).length;
        if (totalMastered >= 5) badges.add('k12-voyager');
        if (totalMastered >= 12) badges.add('grand-architect');

        return {
          ...prev,
          xp: prev.xp + xpGain,
          unlockedBadges: Array.from(badges),
          concepts: nextConcepts,
        };
      });
    },
    []
  );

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

  const totalStars = Object.values(progress.concepts).reduce((acc, c) => acc + c.stars, 0);
  const masteredCount = Object.values(progress.concepts).filter((c) => c.stars >= 1).length;

  return {
    progress,
    totalStars,
    masteredCount,
    markLensExplored,
    markLabExplored,
    recordChallengeResult,
    toggleExplorerMode,
    toggleMuted,
    setStageFilter,
    setDomainFilter,
  };
}
