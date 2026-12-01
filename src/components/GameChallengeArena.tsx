import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Trophy,
  Sparkles,
  Lightbulb,
  CheckCircle2,
  XCircle,
  Star,
  Flame,
  ArrowRight,
  RotateCcw,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  Info,
} from 'lucide-react';
import type {
  BuilderAttemptStatus,
  BuilderSubmissionSnapshot,
  ChallengeEvidenceInput,
  ChallengeEvidenceRecord,
  ChallengeVariantKind,
  ConceptNode,
  ConceptProgress,
  InteractiveQuestion,
  MissionAttemptEvidence,
  MissionSubmissionSnapshot,
  ProfileMode,
} from '../types/curriculum';
import { COGNITIVE_STAGES } from '../data/stagesAndDomains';
import { soundEngine } from '../audio/soundEngine';
import { MathFormula } from './MathFormula';
import { StageCompanion } from './StageCompanion';
import {
  evaluateFractionSubmission,
  getFractionUnitName,
  type FractionEvaluationStatus,
} from '../domain/fractionBuilder';
import {
  MASTERY_REWARDS,
  evaluateAssessedStars,
  getDurableBuilderEvidence,
  getDurableMissionEvidence,
  summarizeVariantItemHistory,
} from '../domain/progressEngine';
import { resolveChallengeSet } from '../domain/freshChallengeVariant';
import {
  getAssistanceTags,
  getBuilderEvidenceLabel,
  getOutcomeLabel,
  getVariantHistoryTags,
} from '../domain/evidenceFormat';

interface GameChallengeArenaProps {
  concept: ConceptNode;
  profileMode: ProfileMode;
  conceptProgress?: ConceptProgress;
  lastEvidence?: ChallengeEvidenceRecord;
  hasIndependentFullMastery?: boolean;
  primaryExposedWithHelp?: boolean;
  onRecordBuilderHint: (variantKind: ChallengeVariantKind) => void;
  onRecordBuilderCheck: (
    variantKind: ChallengeVariantKind,
    snapshot: BuilderSubmissionSnapshot
  ) => void;
  onRecordMissionHint: (variantKind: ChallengeVariantKind, questionId: string) => void;
  onRecordMissionSubmission: (
    variantKind: ChallengeVariantKind,
    questionId: string,
    submission: MissionSubmissionSnapshot
  ) => void;
  onSubmitEvidence: (input: ChallengeEvidenceInput) => ChallengeEvidenceRecord;
}

function makeAttemptId(conceptId: string): string {
  return `${conceptId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const GameChallengeArena: React.FC<GameChallengeArenaProps> = ({
  concept,
  profileMode,
  conceptProgress,
  lastEvidence,
  hasIndependentFullMastery = false,
  primaryExposedWithHelp = false,
  onRecordBuilderHint,
  onRecordBuilderCheck,
  onRecordMissionHint,
  onRecordMissionSubmission,
  onSubmitEvidence,
}) => {
  const [variantKind, setVariantKind] = useState<ChallengeVariantKind>('primary');
  const challengeSet = useMemo(
    () => resolveChallengeSet(concept, variantKind),
    [concept, variantKind]
  );
  const { builderTask, questions, variantLabel } = challengeSet;
  const stageMeta = COGNITIVE_STAGES[concept.stage];

  // Live view of durable per-item evidence for this profile, concept, and active challenge variant
  const progressSlice = useMemo(
    () => ({
      profileMode,
      concepts: conceptProgress ? { [concept.id]: conceptProgress } : {},
    }),
    [profileMode, concept.id, conceptProgress]
  );
  const durableBuilderItem = useMemo(
    () => getDurableBuilderEvidence(progressSlice, concept.id, variantKind),
    [progressSlice, concept.id, variantKind]
  );
  const activeVariantHistory = useMemo(
    () => summarizeVariantItemHistory(progressSlice, concept.id, variantKind),
    [progressSlice, concept.id, variantKind]
  );

  const [attemptId, setAttemptId] = useState<string>(() => makeAttemptId(concept.id));
  const [phase, setPhase] = useState<'builder' | 'questions' | 'result'>('builder');
  const [builderState, setBuilderState] = useState<Record<string, number>>(() => ({
    ...(builderTask.initial ?? {}),
  }));
  const [builderStatus, setBuilderStatus] = useState<BuilderAttemptStatus>('not_attempted');
  const [builderFeedback, setBuilderFeedback] = useState<string | null>(null);
  const [fractionFeedbackKind, setFractionFeedbackKind] =
    useState<FractionEvaluationStatus | null>(null);
  const [showHint, setShowHint] = useState(false);

  // Local attempt state (always merged with durable item evidence above!)
  const [builderHintUsed, setBuilderHintUsed] = useState(false);
  const [builderWrongSubmissions, setBuilderWrongSubmissions] = useState(0);
  const [builderFirstSubmission, setBuilderFirstSubmission] =
    useState<BuilderSubmissionSnapshot | null>(null);

  // Mission round state & assistance evidence
  const [qIndex, setQIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [answeredCorrect, setAnsweredCorrect] = useState<boolean | null>(null);
  const [currentMissionHintUsed, setCurrentMissionHintUsed] = useState(false);
  const [lastMissionAssistedKind, setLastMissionAssistedKind] = useState<
    'none' | 'hint' | 'previously_wrong'
  >('none');
  const [missionHintsUsedCount, setMissionHintsUsedCount] = useState(0);
  const [missionPreviouslyWrongCount, setMissionPreviouslyWrongCount] = useState(0);
  const [independentMissionCorrectCount, setIndependentMissionCorrectCount] = useState(0);
  const [missionEvidence, setMissionEvidence] = useState<MissionAttemptEvidence[]>([]);

  const [score, setScore] = useState(0);
  const [independentScore, setIndependentScore] = useState(0);
  const [assistedScore, setAssistedScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [missionCorrectCount, setMissionCorrectCount] = useState(0);
  const [submittedRecord, setSubmittedRecord] = useState<ChallengeEvidenceRecord | null>(null);

  const submittedAttemptRef = useRef<string | null>(null);

  const resetArena = (
    nextConcept: ConceptNode = concept,
    nextVariant: ChallengeVariantKind = variantKind
  ) => {
    const nextSet = resolveChallengeSet(nextConcept, nextVariant);
    const newId = makeAttemptId(nextConcept.id);
    submittedAttemptRef.current = null;
    setVariantKind(nextVariant);
    setAttemptId(newId);
    setPhase('builder');
    setBuilderState({ ...(nextSet.builderTask.initial ?? {}) });
    setBuilderStatus('not_attempted');
    setBuilderFeedback(null);
    setFractionFeedbackKind(null);
    setShowHint(false);
    setBuilderHintUsed(false);
    setBuilderWrongSubmissions(0);
    setBuilderFirstSubmission(null);
    setQIndex(0);
    setSelectedOpt(null);
    setAnsweredCorrect(null);
    setCurrentMissionHintUsed(false);
    setLastMissionAssistedKind('none');
    setMissionHintsUsedCount(0);
    setMissionPreviouslyWrongCount(0);
    setIndependentMissionCorrectCount(0);
    setMissionEvidence([]);
    setScore(0);
    setIndependentScore(0);
    setAssistedScore(0);
    setStreak(0);
    setMissionCorrectCount(0);
    setSubmittedRecord(null);
  };

  useEffect(() => {
    resetArena(concept, 'primary');
  }, [concept.id, profileMode]);

  const effectiveBuilderHintUsed = builderHintUsed || Boolean(durableBuilderItem?.hintExposed);
  const effectiveBuilderWrongSubmissions = Math.max(
    builderWrongSubmissions,
    durableBuilderItem?.wrongSubmissions ?? 0
  );
  const effectiveBuilderFirstSubmission =
    durableBuilderItem?.firstBuilderSubmission ?? builderFirstSubmission;

  const builderSolved = builderStatus === 'correct';
  const builderWasAssistedInAttempt =
    effectiveBuilderHintUsed || effectiveBuilderWrongSubmissions > 0;

  const checkBuilder = () => {
    if (builderSolved) return;
    const mode = builderTask.mode;
    const t = builderTask.targets;
    const now = Date.now();

    const recordBuilderSubmissionImmediate = (
      values: Record<string, number>,
      passed: boolean,
      feedbackStatus: string
    ) => {
      const snap: BuilderSubmissionSnapshot = {
        values,
        passed,
        feedbackStatus,
        hintExposedBeforeSubmission: effectiveBuilderHintUsed,
        recordedAt: now,
      };
      if (builderFirstSubmission === null && !durableBuilderItem?.firstBuilderSubmission) {
        setBuilderFirstSubmission(snap);
      }
      // Persist immediately before any completion or reload!
      onRecordBuilderCheck(variantKind, snap);
    };

    const awardBuilderPass = () => {
      const assistedBuilder = effectiveBuilderHintUsed || effectiveBuilderWrongSubmissions > 0;
      soundEngine.playSuccess(assistedBuilder ? 1 : 2);
      setBuilderStatus('correct');
      if (assistedBuilder) {
        setAssistedScore((s) => s + MASTERY_REWARDS.ASSISTED_BUILDER_SCORE);
        setScore((s) => s + MASTERY_REWARDS.ASSISTED_BUILDER_SCORE);
        setStreak(0);
      } else {
        setIndependentScore((s) => s + MASTERY_REWARDS.BUILDER_SCORE);
        setScore((s) => s + MASTERY_REWARDS.BUILDER_SCORE);
        setStreak(1);
      }
    };

    // Dedicated mathematically rigorous evaluator for fractions
    if (mode === 'fraction') {
      const num = Math.round(builderState.num ?? 1);
      const den = Math.round(builderState.den ?? 2);
      const res = evaluateFractionSubmission({
        num,
        den,
        targetNum: t.num,
        targetDen: t.den,
        sourceFraction: builderTask.sourceFraction,
        successNote: builderTask.successNote,
      });
      recordBuilderSubmissionImmediate({ num, den }, res.passed, res.status);
      setFractionFeedbackKind(res.status);
      setBuilderFeedback(res.message);
      if (res.passed) {
        awardBuilderPass();
      } else {
        soundEngine.playGentleNudge();
        setBuilderWrongSubmissions((c) => Math.max(c, durableBuilderItem?.wrongSubmissions ?? 0) + 1);
        setBuilderStatus('incorrect');
      }
      return;
    }

    let pass = false;
    let snapshot: Record<string, number> = { ...builderState };
    if (mode === 'ten-frame' || mode === 'count') {
      const count = Math.round(builderState.count ?? 0);
      snapshot = { count };
      pass = count === t.count;
    } else if (mode === 'array') {
      const rows = Math.round(builderState.rows ?? 1);
      const cols = Math.round(builderState.cols ?? 1);
      snapshot = { rows, cols };
      pass = (rows === t.rows && cols === t.cols) || (rows === t.cols && cols === t.rows);
    } else if (mode === 'balance') {
      const x = builderState.x ?? 0;
      snapshot = { x };
      pass = Math.abs(x - t.x) < 0.05;
    } else if (mode === 'line-match' || mode === 'derivative-match') {
      const m = builderState.m ?? 0;
      const b = builderState.b ?? 0;
      snapshot = { m, b };
      pass = Math.abs(m - t.m) < 0.05 && Math.abs(b - t.b) < 0.05;
    } else if (mode === 'parabola-match') {
      const a = builderState.a ?? 1;
      const h = builderState.h ?? 0;
      const k = builderState.k ?? 0;
      snapshot = { a, h, k };
      pass =
        Math.abs(a - t.a) < 0.05 && Math.abs(h - t.h) < 0.05 && Math.abs(k - t.k) < 0.05;
    } else if (mode === 'wave-match') {
      const amp = builderState.amp ?? 1;
      const freq = builderState.freq ?? 1;
      snapshot = { amp, freq };
      pass = Math.abs(amp - t.amp) < 0.05 && Math.abs(freq - t.freq) < 0.05;
    }

    recordBuilderSubmissionImmediate(snapshot, pass, pass ? 'correct' : 'incorrect');

    if (pass) {
      setBuilderFeedback(builderTask.successNote);
      awardBuilderPass();
    } else {
      soundEngine.playGentleNudge();
      setBuilderWrongSubmissions((c) => Math.max(c, durableBuilderItem?.wrongSubmissions ?? 0) + 1);
      setBuilderStatus('incorrect');
      setBuilderFeedback(
        'Not quite a match yet. Adjust the controls to meet the exact target or open the Hint Crystal.'
      );
    }
  };

  const handleSkipBuilder = () => {
    soundEngine.playTick();
    setBuilderStatus('skipped');
    setBuilderFeedback(null);
    setFractionFeedbackKind(null);
    setShowHint(false);
    setCurrentMissionHintUsed(false);
    setLastMissionAssistedKind('none');
    setPhase('questions');
  };

  const handleSelectOption = (idx: number) => {
    if (selectedOpt !== null) return;
    const q = questions[qIndex];
    const durableMission = getDurableMissionEvidence(progressSlice, concept.id, variantKind, q.id);
    setSelectedOpt(idx);

    const isRight = idx === q.correctIndex;
    const hintUsed = currentMissionHintUsed || Boolean(durableMission?.hintExposed);
    const previouslyWrong = Boolean(
      isRight && durableMission?.firstMissionSubmission && !durableMission.firstMissionSubmission.correct
    );
    const isIndependent = isRight && !hintUsed && !previouslyWrong;

    // Immediately persist mission first-submission evidence before completing the challenge!
    onRecordMissionSubmission(variantKind, q.id, {
      optionIndex: idx,
      correct: isRight,
      hintExposedBeforeSubmission: hintUsed,
      recordedAt: Date.now(),
    });

    setAnsweredCorrect(isRight);
    setLastMissionAssistedKind(
      hintUsed ? 'hint' : previouslyWrong ? 'previously_wrong' : 'none'
    );
    if (hintUsed) {
      setMissionHintsUsedCount((c) => c + 1);
    }
    if (previouslyWrong) {
      setMissionPreviouslyWrongCount((c) => c + 1);
    }
    setMissionEvidence((prev) => [
      ...prev,
      {
        questionId: q.id,
        hintUsed,
        previouslyWrong,
        firstOptionIndex: idx,
        correct: isRight,
        independent: isIndependent,
      },
    ]);

    if (isIndependent) {
      const nextStreak = streak + 1;
      const pts =
        MASTERY_REWARDS.MISSION_BASE_SCORE + nextStreak * MASTERY_REWARDS.STREAK_BONUS_STEP;
      setStreak(nextStreak);
      setMissionCorrectCount((c) => c + 1);
      setIndependentMissionCorrectCount((c) => c + 1);
      setIndependentScore((s) => s + pts);
      setScore((s) => s + pts);
      soundEngine.playSuccess(nextStreak);
    } else if (isRight) {
      // Hinted or previously-wrong mission answer earns assisted practice score only and breaks independent streak
      setStreak(0);
      setMissionCorrectCount((c) => c + 1);
      setAssistedScore((s) => s + MASTERY_REWARDS.ASSISTED_MISSION_SCORE);
      setScore((s) => s + MASTERY_REWARDS.ASSISTED_MISSION_SCORE);
      soundEngine.playSuccess(1);
    } else {
      setStreak(0);
      soundEngine.playGentleNudge();
    }
  };

  const advanceQuestion = () => {
    soundEngine.playTick();
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1);
      setSelectedOpt(null);
      setAnsweredCorrect(null);
      setShowHint(false);
      setCurrentMissionHintUsed(false);
      setLastMissionAssistedKind('none');
    } else {
      if (submittedAttemptRef.current !== attemptId) {
        submittedAttemptRef.current = attemptId;
        const record = onSubmitEvidence({
          attemptId,
          variantKind,
          variantLabel,
          builderStatus,
          builderHintUsed: effectiveBuilderHintUsed,
          builderWrongSubmissions: effectiveBuilderWrongSubmissions,
          builderFirstSubmission: effectiveBuilderFirstSubmission,
          missionCorrectCount,
          missionTotalCount: questions.length,
          missionHintsUsedCount,
          independentMissionCorrectCount,
          missionEvidence,
          score,
          independentScore,
          assistedScore,
        });
        setSubmittedRecord(record);
        if (record.outcome === 'independent_full_mastery' || record.assessedStars >= 1) {
          soundEngine.playFanfare();
        } else {
          soundEngine.playGentleNudge();
        }
      }
      setPhase('result');
    }
  };

  const renderInteractiveBuilder = () => {
    const mode = builderTask.mode;

    // A. TEN-FRAME CLICKABLE LANTERN BOARD
    if (mode === 'ten-frame') {
      const count = Math.round(builderState.count ?? 0);
      return (
        <div className="space-y-4">
          <div
            role="group"
            aria-label="Ten-frame lantern grid"
            className="grid grid-cols-5 gap-2.5 max-w-md mx-auto p-4 rounded-2xl bg-slate-950/80 border border-emerald-400/25"
          >
            {Array.from({ length: 10 }).map((_, i) => {
              const lit = i < count;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`Ten-frame slot ${i + 1}, ${lit ? 'lit' : 'empty'}`}
                  aria-pressed={lit}
                  onClick={() => {
                    soundEngine.playPop(i);
                    setBuilderState({ count: lit && i === count - 1 ? i : i + 1 });
                    setBuilderFeedback(null);
                  }}
                  className={`aspect-square rounded-xl border-2 flex items-center justify-center transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    lit
                      ? 'bg-emerald-400/25 border-emerald-400 shadow-lg shadow-emerald-500/25 scale-105'
                      : 'bg-slate-900 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-full transition-all ${
                      lit
                        ? i < 5
                          ? 'bg-emerald-400 shadow-inner'
                          : 'bg-amber-400 shadow-inner'
                        : 'bg-slate-800'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <div className="text-center text-sm text-slate-300">
            Currently Lit: <strong className="text-emerald-300 text-lg font-mono-math">{count}</strong> / 10
          </div>
        </div>
      );
    }

    // B. TACTILE BLOCK / NUMBER COUNTER BUILDER
    if (mode === 'count') {
      const count = Math.round(builderState.count ?? 0);
      const tens = Math.floor(count / 10);
      const ones = count % 10;
      return (
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-950/80 border border-white/10 p-5 flex flex-col items-center gap-4">
            <div data-testid="count-builder-value" className="text-4xl font-extrabold text-amber-300 font-mono-math">
              {count}
            </div>
            <div className="flex flex-wrap items-end justify-center gap-2 min-h-[68px]" aria-hidden="true">
              {Array.from({ length: Math.min(tens, 10) }).map((_, i) => (
                <div
                  key={`t-${i}`}
                  className="w-5 h-16 rounded-md bg-gradient-to-t from-sky-600 to-sky-400 border border-sky-200/40 shadow"
                />
              ))}
              {Array.from({ length: ones }).map((_, i) => (
                <div
                  key={`o-${i}`}
                  className="w-6 h-6 rounded-md bg-gradient-to-t from-emerald-600 to-emerald-400 border border-emerald-200/40 shadow"
                />
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Adjust count value">
              {[-10, -1, +1, +5, +10].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  aria-label={delta > 0 ? `Add ${delta}` : `Subtract ${Math.abs(delta)}`}
                  onClick={() => {
                    soundEngine.playPop(delta > 0 ? 4 : 1);
                    setBuilderState({ count: Math.max(0, Math.min(100, count + delta)) });
                    setBuilderFeedback(null);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-sm font-bold text-white cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  {delta > 0 ? `+${delta}` : delta}
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    }

    // C. RECTANGULAR ARRAY / AREA BUILDER
    if (mode === 'array') {
      const rows = Math.round(builderState.rows ?? 2);
      const cols = Math.round(builderState.cols ?? 2);
      return (
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-950/80 border border-sky-400/25 p-5 flex flex-col items-center gap-4">
            <div className="text-base font-bold text-sky-200">
              {rows} Rows × {cols} Columns = <span className="text-amber-300 text-xl">{rows * cols}</span> tiles
              <span className="text-slate-400 text-xs ml-2">(Perimeter = {2 * (rows + cols)})</span>
            </div>
            <div
              className="grid gap-1.5 p-3 rounded-xl bg-slate-900 border border-white/10"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
              aria-hidden="true"
            >
              {Array.from({ length: rows * cols }).map((_, i) => (
                <div
                  key={i}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-br from-sky-400 to-indigo-500 border border-sky-200/40 shadow-sm"
                />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-md">
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-300">
                  <label htmlFor="array-rows-input">Rows</label>
                  <span className="font-mono-math text-amber-300">{rows}</span>
                </div>
                <input
                  id="array-rows-input"
                  type="range"
                  min={1}
                  max={7}
                  value={rows}
                  onChange={(e) => {
                    soundEngine.playTick();
                    setBuilderState((s) => ({ ...s, rows: Number(e.target.value) }));
                  }}
                  className="lumina-slider w-full focus-visible:outline-2 focus-visible:outline-amber-300"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-300">
                  <label htmlFor="array-cols-input">Columns</label>
                  <span className="font-mono-math text-amber-300">{cols}</span>
                </div>
                <input
                  id="array-cols-input"
                  type="range"
                  min={1}
                  max={8}
                  value={cols}
                  onChange={(e) => {
                    soundEngine.playTick();
                    setBuilderState((s) => ({ ...s, cols: Number(e.target.value) }));
                  }}
                  className="lumina-slider w-full focus-visible:outline-2 focus-visible:outline-amber-300"
                />
              </div>
            </div>
          </div>
        </div>
      );
    }

    // D. INTERACTIVE FRACTION PIE & BAR BUILDER (Explicitly Named Controls & Requested Unit!)
    if (mode === 'fraction') {
      const den = Math.max(2, Math.round(builderState.den ?? 4));
      const num = Math.max(0, Math.min(den, Math.round(builderState.num ?? 1)));
      const targetDen = Math.max(2, Math.round(builderTask.targets.den ?? 4));
      const requestedUnit = builderTask.requestedUnit ?? getFractionUnitName(targetDen);
      const currentUnit = getFractionUnitName(den);
      const R = 74;

      return (
        <div className="rounded-2xl bg-slate-950/80 border border-amber-400/25 p-5 space-y-4">
          {/* Requested Unit Banner (explicitly exposed as accessible text) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-400/10 border border-amber-400/30 px-3.5 py-2 text-xs">
            <span data-testid="fraction-requested-unit" className="font-bold text-amber-200">
              Requested Unit: <span className="capitalize text-white">{requestedUnit}</span> (denominator = {targetDen})
            </span>
            <span data-testid="fraction-current-readout" className="text-slate-200 font-mono-math">
              Current: {num}/{den} ({num} {currentUnit})
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            <svg
              viewBox="0 0 180 180"
              className="w-44 h-44 shrink-0"
              role="img"
              aria-label={`Fraction circle showing ${num} out of ${den} ${currentUnit}`}
            >
              {Array.from({ length: den }).map((_, i) => {
                const a0 = (i / den) * Math.PI * 2 - Math.PI / 2;
                const a1 = ((i + 1) / den) * Math.PI * 2 - Math.PI / 2;
                const x1 = 90 + Math.cos(a0) * R;
                const y1 = 90 + Math.sin(a0) * R;
                const x2 = 90 + Math.cos(a1) * R;
                const y2 = 90 + Math.sin(a1) * R;
                const largeArc = a1 - a0 > Math.PI ? 1 : 0;
                const lit = i < num;
                return (
                  <path
                    key={i}
                    d={`M 90 90 L ${x1} ${y1} A ${R} ${R} 0 ${largeArc} 1 ${x2} ${y2} Z`}
                    fill={lit ? '#fbbf24' : '#1e293b'}
                    stroke="#0f172a"
                    strokeWidth="2.5"
                    className="cursor-pointer transition-colors"
                    onClick={() => {
                      soundEngine.playPop(i);
                      setBuilderState((s) => ({ ...s, num: lit && i === num - 1 ? i : i + 1 }));
                      setBuilderFeedback(null);
                      setFractionFeedbackKind(null);
                    }}
                  />
                );
              })}
            </svg>

            <div className="space-y-4 w-full max-w-xs">
              <div className="text-center text-2xl font-extrabold text-amber-300" aria-hidden="true">
                <MathFormula math={`\\frac{${num}}{${den}} = ${((num / den) * 100).toFixed(0)}\\%`} />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-300">
                  <label htmlFor="fraction-numerator-input" className="font-semibold">
                    Numerator (Lit Slices)
                  </label>
                  <span className="font-mono-math text-amber-300 font-bold">{num}</span>
                </div>
                <input
                  id="fraction-numerator-input"
                  type="range"
                  min={0}
                  max={den}
                  step={1}
                  value={num}
                  aria-valuetext={`${num} of ${den} ${currentUnit}`}
                  onChange={(e) => {
                    soundEngine.playTick();
                    setBuilderState((s) => ({ ...s, num: Number(e.target.value) }));
                    setBuilderFeedback(null);
                    setFractionFeedbackKind(null);
                  }}
                  className="lumina-slider w-full focus-visible:outline-2 focus-visible:outline-amber-300"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-300">
                  <label htmlFor="fraction-denominator-input" className="font-semibold">
                    Denominator (Equal Slices / Unit)
                  </label>
                  <span className="font-mono-math text-sky-300 font-bold">
                    {den} ({currentUnit})
                  </span>
                </div>
                <input
                  id="fraction-denominator-input"
                  type="range"
                  min={2}
                  max={10}
                  step={1}
                  value={den}
                  aria-valuetext={`${den} equal slices (${currentUnit})`}
                  onChange={(e) => {
                    soundEngine.playTick();
                    const nextDen = Number(e.target.value);
                    setBuilderState((s) => ({
                      ...s,
                      den: nextDen,
                      num: Math.min(s.num ?? 1, nextDen),
                    }));
                    setBuilderFeedback(null);
                    setFractionFeedbackKind(null);
                  }}
                  className="lumina-slider w-full focus-visible:outline-2 focus-visible:outline-amber-300"
                />
              </div>
            </div>
          </div>
        </div>
      );
    }

    // E. INTERACTIVE BALANCE SCALE FORGE
    if (mode === 'balance') {
      const coeff = builderState.coeff ?? 1;
      const leftConst = builderState.leftConst ?? 3;
      const rightConst = builderState.rightConst ?? 9;
      const xVal = builderState.x ?? 1;
      const lhs = coeff * xVal + leftConst;
      const tilt = Math.max(-16, Math.min(16, (rightConst - lhs) * 1.8));
      const eq = Math.abs(lhs - rightConst) < 0.05;
      return (
        <div className="rounded-2xl bg-slate-950/80 border border-violet-400/25 p-5 space-y-4">
          <svg viewBox="0 0 500 175" className="w-full max-w-lg mx-auto h-40" role="img" aria-label={`Balance scale: left pan ${lhs}, right pan ${rightConst}`}>
            <polygon points="250,95 232,155 268,155" fill="#fbbf24" />
            <g transform={`rotate(${tilt}, 250, 95)`}>
              <rect x="85" y="88" width="330" height="10" rx="5" fill={eq ? '#34d399' : '#fbbf24'} />
              <rect x="100" y="46" width="105" height="40" rx="10" fill="#7c3aed" />
              <text x="152" y="71" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="800">
                {coeff > 1 ? `${coeff}(${xVal})` : `${xVal}`} {leftConst >= 0 ? `+ ${leftConst}` : `− ${Math.abs(leftConst)}`} = {lhs}
              </text>
              <rect x="295" y="46" width="105" height="40" rx="10" fill="#0284c7" />
              <text x="347" y="71" textAnchor="middle" fill="#fff" fontSize="16" fontWeight="800">
                {rightConst}
              </text>
            </g>
          </svg>
          <div className="max-w-sm mx-auto space-y-1.5">
            <div className="flex justify-between text-xs text-slate-300">
              <label htmlFor="balance-x-input">Tune Mystery Value (x)</label>
              <span className="font-mono-math text-lg text-violet-300 font-bold">x = {xVal}</span>
            </div>
            <input
              id="balance-x-input"
              type="range"
              min={0}
              max={12}
              step={1}
              value={xVal}
              onChange={(e) => {
                soundEngine.playTick();
                setBuilderState((s) => ({ ...s, x: Number(e.target.value) }));
              }}
              className="lumina-slider w-full focus-visible:outline-2 focus-visible:outline-amber-300"
            />
          </div>
        </div>
      );
    }

    // F. GRAPH / PARABOLA / WAVE / DERIVATIVE TANGENT MATCHER
    const isLine = mode === 'line-match' || mode === 'derivative-match';
    const isPara = mode === 'parabola-match';
    const isWave = mode === 'wave-match';

    const toX = (x: number) => 260 + x * 44;
    const toY = (y: number) => 125 - y * 22;

    const evalCurve = (vals: Record<string, number>, x: number) => {
      if (isLine) return (vals.m ?? 1) * x + (vals.b ?? 0);
      if (isPara) return (vals.a ?? 1) * Math.pow(x - (vals.h ?? 0), 2) + (vals.k ?? 0);
      return (vals.amp ?? 1) * Math.sin((vals.freq ?? 1) * x);
    };

    const buildPts = (vals: Record<string, number>) => {
      const pts: string[] = [];
      for (let i = 0; i <= 70; i++) {
        const x = -4.8 + (i / 70) * 9.6;
        const y = evalCurve(vals, x);
        if (y > -5.5 && y < 6) pts.push(`${toX(x).toFixed(1)},${toY(y).toFixed(1)}`);
      }
      return pts.join(' ');
    };

    const baseQuadPts =
      mode === 'derivative-match'
        ? Array.from({ length: 60 }, (_, i) => {
            const x = -2.4 + (i / 59) * 4.8;
            return `${toX(x).toFixed(1)},${toY(x * x).toFixed(1)}`;
          }).join(' ')
        : null;

    return (
      <div className="rounded-2xl bg-slate-950/80 border border-sky-400/25 p-4 space-y-4">
        <svg viewBox="0 0 520 250" className="w-full h-56 rounded-xl bg-[#060a15] border border-white/8" role="img" aria-label="Interactive curve matcher graph">
          <line x1="25" y1="125" x2="495" y2="125" stroke="#334155" strokeWidth="1.5" />
          <line x1="260" y1="12" x2="260" y2="238" stroke="#334155" strokeWidth="1.5" />
          {baseQuadPts && <polyline points={baseQuadPts} fill="none" stroke="#94a3b8" strokeWidth="2" opacity="0.55" />}
          <polyline points={buildPts(builderTask.targets)} fill="none" stroke="#fbbf24" strokeWidth="4" strokeDasharray="8 6" opacity="0.7" />
          <polyline points={buildPts(builderState)} fill="none" stroke="#34d399" strokeWidth="3.5" />
          <text x="16" y="24" fill="#fbbf24" fontSize="11" fontWeight="700">--- Target Trail</text>
          <text x="16" y="42" fill="#34d399" fontSize="11" fontWeight="700">─── Your Live Curve</text>
        </svg>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {isLine && (
            <>
              <MiniSlider label="Slope (m)" value={builderState.m ?? 1} min={-3} max={4} step={1} onChange={(v) => setBuilderState((s) => ({ ...s, m: v }))} />
              <MiniSlider label="Y-Intercept (b)" value={builderState.b ?? 0} min={-3} max={5} step={1} onChange={(v) => setBuilderState((s) => ({ ...s, b: v }))} />
            </>
          )}
          {isPara && (
            <>
              <MiniSlider label="Curvature (a)" value={builderState.a ?? 1} min={-2} max={2} step={1} onChange={(v) => setBuilderState((s) => ({ ...s, a: v }))} />
              <MiniSlider label="Vertex X (h)" value={builderState.h ?? 0} min={-3} max={3} step={1} onChange={(v) => setBuilderState((s) => ({ ...s, h: v }))} />
              <MiniSlider label="Vertex Y (k)" value={builderState.k ?? 0} min={-3} max={5} step={1} onChange={(v) => setBuilderState((s) => ({ ...s, k: v }))} />
            </>
          )}
          {isWave && (
            <>
              <MiniSlider label="Amplitude (A)" value={builderState.amp ?? 1} min={1} max={3} step={1} onChange={(v) => setBuilderState((s) => ({ ...s, amp: v }))} />
              <MiniSlider label="Frequency (B)" value={builderState.freq ?? 1} min={1} max={3} step={1} onChange={(v) => setBuilderState((s) => ({ ...s, freq: v }))} />
            </>
          )}
        </div>
      </div>
    );
  };

  const renderVisualCue = (q: InteractiveQuestion) => {
    if (!q.visualCue) return null;
    const { kind, params } = q.visualCue;
    if (kind === 'fraction') {
      const num = Number(params.num ?? 1);
      const den = Number(params.den ?? 4);
      return (
        <div className="flex items-center gap-1.5 my-2" aria-hidden="true">
          {Array.from({ length: den }).map((_, i) => (
            <div
              key={i}
              className={`h-6 flex-1 rounded-md border ${
                i < num ? 'bg-amber-400/75 border-amber-200' : 'bg-slate-800 border-slate-700'
              }`}
            />
          ))}
        </div>
      );
    }
    if (kind === 'blocks') {
      const count = Math.min(25, Number(params.count ?? 8));
      return (
        <div className="flex flex-wrap gap-1.5 my-2 p-2.5 rounded-xl bg-slate-950/70 border border-white/10" aria-hidden="true">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="w-4 h-4 rounded bg-emerald-400/80 border border-emerald-200/40" />
          ))}
        </div>
      );
    }
    return null;
  };

  // CHALLENGE RESULT SCREEN (Clearly distinguishes Assisted Practice vs Independent Full Mastery!)
  if (phase === 'result' && submittedRecord) {
    const rec = submittedRecord;
    const isIndependentFull = rec.outcome === 'independent_full_mastery';
    const isAssisted = rec.wasAssisted;
    const hasStars = rec.assessedStars >= 1;
    const builderLabel = getBuilderEvidenceLabel(rec, builderTask.mode);
    const assistanceTags = getAssistanceTags(rec, builderTask.mode);

    const headline = isIndependentFull
      ? 'Independent Full Mastery Achieved!'
      : rec.outcome === 'assisted_mastery'
        ? 'Assisted Practice & Partial Mastery Recorded'
        : rec.outcome === 'assisted_practice'
          ? 'Assisted Practice Recorded — No Mastery Stars Yet'
          : rec.outcome === 'mastered'
            ? 'Assessed Mastery Earned!'
            : rec.outcome === 'practice_only'
              ? 'Practice Attempt Recorded — More Evidence Needed'
              : 'Attempt Complete — No Mastery Awarded';

    return (
      <section
        aria-label="Challenge result summary"
        data-testid="challenge-result-panel"
        data-outcome={rec.outcome}
        className={`glass-card rounded-3xl p-6 sm:p-8 text-center space-y-5 max-w-2xl mx-auto border ${
          isIndependentFull
            ? 'border-emerald-400/45'
            : hasStars
              ? 'border-amber-400/35'
              : 'border-slate-500/35'
        }`}
      >
        <div
          className={`inline-flex items-center justify-center w-18 h-18 rounded-3xl border mx-auto shadow-lg ${
            isIndependentFull
              ? 'bg-emerald-400/15 border-emerald-400/45 shadow-emerald-500/20'
              : hasStars
                ? 'bg-amber-400/15 border-amber-400/40 shadow-amber-500/20'
                : 'bg-slate-800/80 border-slate-500/40'
          }`}
        >
          {isIndependentFull ? (
            <Trophy className="w-9 h-9 text-emerald-300" aria-hidden="true" />
          ) : hasStars ? (
            <Trophy className="w-9 h-9 text-amber-300" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-9 h-9 text-slate-300" aria-hidden="true" />
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span
              data-testid="result-outcome-badge"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                isIndependentFull
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                  : isAssisted
                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                    : hasStars
                      ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                      : 'bg-slate-800 border-slate-600 text-slate-300'
              }`}
            >
              {getOutcomeLabel(rec.outcome, rec.assessedStars)}
            </span>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/8 border border-white/10 text-slate-300">
              {rec.variantLabel}
            </span>
          </div>

          <h3 className="text-2xl font-bold text-white">{headline}</h3>
          <p data-testid="result-explanation" className="text-sm text-slate-200 leading-relaxed">
            {rec.explanationSummary}
          </p>
        </div>

        {/* Recorded Evidence Tags (Hint Crystal, Builder Corrections, Mission Hints) */}
        {assistanceTags.length > 0 && (
          <div
            data-testid="result-assistance-tags"
            className="flex flex-wrap items-center justify-center gap-1.5"
          >
            {assistanceTags.map((tag) => (
              <span
                key={tag}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                  isIndependentFull
                    ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-200'
                    : 'bg-amber-500/12 border-amber-400/30 text-amber-200'
                }`}
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Visual Star Row */}
        <div
          className="flex items-center justify-center gap-3"
          aria-label={`Assessed mastery: ${rec.assessedStars} out of 3 stars`}
        >
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              aria-hidden="true"
              className={`w-10 h-10 transition-transform ${
                s <= rec.assessedStars
                  ? 'text-amber-400 fill-amber-400 scale-110 drop-shadow-[0_0_12px_rgba(251,191,36,0.7)]'
                  : 'text-slate-700'
              }`}
            />
          ))}
        </div>

        {/* Structured Outcome Breakdown: Builder vs Missions vs Score vs Assessed Stars */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-left">
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Builder</div>
            <div data-testid="result-builder-status" className="text-xs font-bold text-white mt-0.5 leading-snug">
              {builderLabel}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Missions</div>
            <div data-testid="result-mission-count" className="text-sm font-bold text-sky-200 mt-0.5">
              {rec.missionCorrectCount} / {rec.missionTotalCount} Correct
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {rec.independentMissionCorrectCount} unaided
              {rec.missionHintsUsedCount > 0 ? ` · ${rec.missionHintsUsedCount} hinted` : ''}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Arena Score</div>
            <div data-testid="result-score" className="text-lg font-extrabold text-amber-300 font-mono-math">
              {rec.score}
            </div>
            <div data-testid="result-score-breakdown" className="text-[10px] text-slate-400 font-mono-math">
              {rec.independentScore} ind{rec.assistedScore > 0 ? ` · ${rec.assistedScore} asst` : ''}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Assessed Stars</div>
            <div data-testid="result-stars" className="text-lg font-extrabold text-emerald-300 font-mono-math">
              {rec.assessedStars} / 3
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-amber-400/8 border border-amber-400/25 p-3 flex items-center justify-between">
            <span className="text-amber-200 font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" /> Mastery XP Awarded
            </span>
            <span data-testid="result-mastery-xp" className="font-mono-math font-bold text-amber-300 text-sm">
              +{rec.masteryXpAwarded} XP
            </span>
          </div>
          <div className="rounded-xl bg-sky-400/8 border border-sky-400/25 p-3 flex items-center justify-between">
            <span className="text-sky-200 font-semibold">Practice XP Awarded</span>
            <span data-testid="result-practice-xp" className="font-mono-math font-bold text-sky-300 text-sm">
              +{rec.practiceXpAwarded} XP
            </span>
          </div>
        </div>

        {/* Independent Full-Mastery Qualification & Next-Step Guidance */}
        <div
          data-testid="result-remaining"
          className={`rounded-2xl p-3.5 text-left text-xs border space-y-1 ${
            isIndependentFull || hasIndependentFullMastery
              ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-100'
              : 'bg-slate-950/80 border-amber-400/25 text-slate-200'
          }`}
        >
          <div
            data-testid="result-independent-status"
            className="font-bold flex items-center gap-1.5 text-white"
          >
            <Info className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            {rec.independentFullMasteryBonusAwarded
              ? `Independent Full-Mastery Bonus Earned (+${MASTERY_REWARDS.INDEPENDENT_FULL_MASTERY_BONUS_XP} XP)`
              : isIndependentFull || hasIndependentFullMastery
                ? 'Independent Full Mastery Already Verified (One-Time Bonuses Claimed)'
                : 'What Qualifies for Remaining Independent Mastery Evidence'}
          </div>
          <p className="leading-relaxed text-slate-300">
            {hasIndependentFullMastery && !isIndependentFull
              ? 'Your verified Independent Full Mastery (3/3★) on this topic remains saved. Repeated or assisted runs never double-award bonuses.'
              : rec.remainingRequirements}
          </p>
          {hasStars && !rec.firstMasteryBonusAwarded && !rec.independentFullMasteryBonusAwarded && (
            <p className="text-[11px] text-slate-400 pt-0.5">
              First-completion and independent mastery bonuses are one-time awards and never repeat on replayed results.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {!isIndependentFull && !hasIndependentFullMastery && variantKind !== 'fresh' && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPortalOpen();
                resetArena(concept, 'fresh');
              }}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20 hover:brightness-110 transition focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Try Fresh Alternative Challenge
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playTick();
              resetArena(concept, variantKind);
            }}
            className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-sm font-bold text-white inline-flex items-center gap-2 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            {isIndependentFull || hasIndependentFullMastery
              ? 'Replay Challenge'
              : variantKind === 'fresh'
                ? 'Retry Fresh Challenge'
                : 'Replay Standard Challenge'}
          </button>
        </div>
      </section>
    );
  }

  const currentQ = questions[qIndex];
  const durableCurrentMission = currentQ
    ? getDurableMissionEvidence(progressSlice, concept.id, variantKind, currentQ.id)
    : undefined;
  const effectiveCurrentMissionHintUsed =
    currentMissionHintUsed || Boolean(durableCurrentMission?.hintExposed);
  const effectiveCurrentMissionPreviouslyWrong = Boolean(
    durableCurrentMission?.firstMissionSubmission &&
      !durableCurrentMission.firstMissionSubmission.correct
  );

  const priorStandardItemAssisted =
    variantKind === 'primary' && primaryExposedWithHelp && !hasIndependentFullMastery;
  const projectedEval = evaluateAssessedStars({
    builderStatus,
    builderHintUsed: effectiveBuilderHintUsed,
    builderWrongSubmissions: effectiveBuilderWrongSubmissions,
    missionCorrectCount,
    missionTotalCount: questions.length,
    missionHintsUsedCount,
    missionPreviouslyWrongCount,
    independentMissionCorrectCount,
    score,
    priorStandardItemAssisted,
  });

  const persistedTags = lastEvidence
    ? getAssistanceTags(lastEvidence, concept.challenge.builderTask.mode)
    : [];
  const activeVariantTags = getVariantHistoryTags(activeVariantHistory, builderTask.mode);

  return (
    <div className="space-y-4">
      {/* Arena Header Bar */}
      <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <StageCompanion stage={concept.stage} size="sm" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                {concept.challenge.arenaTitle}
              </span>
              <span
                data-testid="challenge-variant-badge"
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                  variantKind === 'fresh'
                    ? activeVariantHistory.hasAnyAssistance
                      ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                      : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-white/8 border-white/15 text-slate-300'
                }`}
              >
                {variantLabel}
              </span>
            </div>
            <div className="text-xs text-slate-300">{concept.challenge.missionBrief}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3 py-1.5 rounded-xl bg-slate-950/80 border border-white/10 text-xs font-bold text-amber-300 font-mono-math">
            Score: {score}
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-orange-500/15 border border-orange-400/30 text-xs font-bold text-orange-300 flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" aria-hidden="true" /> {streak}× Streak
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-400/30 text-xs font-semibold text-sky-200">
            {phase === 'builder' ? 'Stage 1/4: Tactile Build' : `Stage ${qIndex + 2}/4: Mission`}
          </div>
        </div>
      </div>

      {/* Persisted Pre-Submission Item Evidence Banner (Visible even BEFORE any challenge is submitted!) */}
      {!lastEvidence && activeVariantHistory.hasAnyAssistance && (
        <div
          data-testid="persisted-item-evidence-banner"
          className="rounded-2xl p-4 border bg-amber-500/10 border-amber-400/35 text-amber-100 text-xs space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-white">
                Recorded Item Evidence ({variantLabel}):
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-950/75 border border-amber-400/30 font-bold text-amber-200">
                Assisted History Active
              </span>
            </div>

            {!hasIndependentFullMastery && variantKind !== 'fresh' && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPortalOpen();
                  resetArena(concept, 'fresh');
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110 transition focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Try Fresh Alternative Challenge
              </button>
            )}
          </div>

          <div data-testid="persisted-item-evidence-flags" className="flex flex-wrap gap-1.5">
            {activeVariantTags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-md bg-slate-950/70 border border-white/12 text-[11px] font-semibold"
              >
                {tag}
              </span>
            ))}
          </div>

          <p className="text-slate-200 leading-relaxed">
            Prior hints or incorrect checks on this item remain attached across refreshes, navigation, and additional tabs.
            {variantKind === 'primary'
              ? ' Switch to the Fresh Alternative Challenge for a clean item eligible for Independent Full Mastery (3/3★).'
              : ' This alternative item is classified by its own recorded history as assisted practice.'}
          </p>
        </div>
      )}

      {/* Persisted Assessment Evidence Banner (Survives navigation & page reload!) */}
      {lastEvidence && (
        <div
          data-testid="persisted-evidence-summary"
          className={`rounded-2xl p-4 border text-xs space-y-2 ${
            hasIndependentFullMastery
              ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-100'
              : lastEvidence.wasAssisted
                ? 'bg-amber-500/10 border-amber-400/35 text-amber-100'
                : 'bg-slate-900/80 border-white/12 text-slate-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-white">
                Last Recorded Attempt ({lastEvidence.variantLabel}):
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-950/75 border border-white/15 font-bold">
                {getOutcomeLabel(lastEvidence.outcome, lastEvidence.assessedStars)}
              </span>
              <span className="font-mono-math text-slate-300">
                Score {lastEvidence.score} ({lastEvidence.independentScore} ind
                {lastEvidence.assistedScore > 0 ? ` · ${lastEvidence.assistedScore} asst` : ''})
              </span>
            </div>

            {!hasIndependentFullMastery && variantKind !== 'fresh' && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPortalOpen();
                  resetArena(concept, 'fresh');
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110 transition focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Try Fresh Alternative Challenge
              </button>
            )}
            {variantKind === 'fresh' && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTick();
                  resetArena(concept, 'primary');
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 font-semibold text-xs cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                Switch to Standard Challenge
              </button>
            )}
          </div>

          {persistedTags.length > 0 && (
            <div data-testid="persisted-evidence-flags" className="flex flex-wrap gap-1.5">
              {persistedTags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-md bg-slate-950/70 border border-white/12 text-[11px] font-semibold"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <p className="text-slate-200 leading-relaxed">{lastEvidence.explanationSummary}</p>
          {!hasIndependentFullMastery && (
            <p className="text-[11px] text-slate-300 leading-relaxed">
              <strong className="text-amber-200">To earn remaining evidence:</strong>{' '}
              {lastEvidence.remainingRequirements}
            </p>
          )}
        </div>
      )}

      {/* Active Fresh Challenge Notice (Classified strictly by the fresh alternative's OWN durable history!) */}
      {variantKind === 'fresh' &&
        (activeVariantHistory.hasAnyAssistance ? (
          <div
            data-testid="fresh-variant-assisted-banner"
            className="rounded-xl bg-amber-500/12 border border-amber-400/35 px-4 py-2.5 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              <strong className="text-amber-300">Fresh Alternative Challenge (Assisted History):</strong>{' '}
              This alternative has its own recorded assistance ({activeVariantTags.join(' · ')}) and is classified as assisted practice.
            </span>
          </div>
        ) : (
          <div
            data-testid="fresh-variant-banner"
            className="rounded-xl bg-emerald-500/12 border border-emerald-400/35 px-4 py-2.5 text-xs text-emerald-100 flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              <strong className="text-emerald-300">Fresh Alternative Challenge active:</strong> Solve this new builder item on your first try and all 3 fresh missions without hints to qualify for Independent Full Mastery (3/3★).
            </span>
          </div>
        ))}

      {/* PHASE 1: TACTILE INTERACTIVE MANIPULATIVE CHALLENGE */}
      {phase === 'builder' && (
        <div className="glass-card rounded-2xl p-5 space-y-4 border border-white/12">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Hands-On Interactive Challenge
              </div>
              {builderWasAssistedInAttempt && (
                <span
                  data-testid="attempt-assistance-status"
                  className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-[11px] font-bold text-amber-200"
                >
                  Assisted practice recorded (
                  {[
                    effectiveBuilderHintUsed ? 'Hint Crystal used' : null,
                    effectiveBuilderWrongSubmissions > 0
                      ? `${effectiveBuilderWrongSubmissions} prior check${effectiveBuilderWrongSubmissions > 1 ? 's' : ''}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  )
                </span>
              )}
            </div>
            <h4 className="text-lg font-bold text-white">{builderTask.instruction}</h4>
            <p className="text-xs text-slate-400">{builderTask.storyContext}</p>
          </div>

          {renderInteractiveBuilder()}

          {showHint && (
            <div
              data-testid="builder-hint-box"
              className="rounded-xl bg-amber-500/12 border border-amber-400/30 p-3 text-xs text-amber-100 space-y-1"
            >
              <div className="flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>{stageMeta.mentorName}’s Hint:</strong> {builderTask.hint}
                </span>
              </div>
              <div className="text-[11px] text-amber-300/90 pl-6 font-semibold">
                Hint exposure recorded: this builder now counts as assisted practice rather than independent full mastery.
              </div>
            </div>
          )}

          {builderFeedback && (
            <div
              role={builderSolved ? 'status' : 'alert'}
              aria-live={builderSolved ? 'polite' : 'assertive'}
              data-testid="builder-feedback"
              data-feedback-status={fractionFeedbackKind ?? (builderSolved ? 'correct' : 'incorrect')}
              className={`rounded-xl p-3 text-xs font-semibold flex items-start gap-2 border ${
                builderSolved
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                  : fractionFeedbackKind === 'equivalent_wrong_unit'
                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-100'
                    : 'bg-rose-500/12 border-rose-400/30 text-rose-200'
              }`}
            >
              {builderSolved ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : fractionFeedbackKind === 'equivalent_wrong_unit' ? (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="space-y-1">
                <span>{builderFeedback}</span>
                {builderSolved && builderWasAssistedInAttempt && (
                  <div className="text-[11px] text-amber-200 font-normal">
                    Recorded as assisted builder practice (+{MASTERY_REWARDS.ASSISTED_BUILDER_SCORE} pts). Complete a Fresh Alternative Challenge unaided afterward to earn Independent Full Mastery.
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {!builderSolved ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTick();
                  if (!showHint) {
                    setBuilderHintUsed(true);
                    onRecordBuilderHint(variantKind);
                  }
                  setShowHint((h) => !h);
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/30 text-xs font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                {showHint ? 'Hide Hint Crystal' : 'Hint Crystal'}
              </button>
            ) : (
              <div />
            )}

            {!builderSolved ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSkipBuilder}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  Skip to Missions
                </button>
                <button
                  type="button"
                  onClick={checkBuilder}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/25 hover:brightness-110 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  Lock In & Check!
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTick();
                  setPhase('questions');
                  setShowHint(false);
                  setCurrentMissionHintUsed(false);
                  setLastMissionAssistedKind('none');
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 font-bold text-sm flex items-center gap-2 cursor-pointer shadow-lg shadow-amber-500/25 hover:brightness-110 transition focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                Continue to Real-World Missions <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* PHASE 2: REAL-WORLD STORY MISSIONS */}
      {phase === 'questions' && currentQ && (
        <div className="glass-card rounded-2xl p-5 space-y-4 border border-white/12">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-400">
              Builder Status:{' '}
              <strong
                className={
                  builderStatus === 'correct' && !builderWasAssistedInAttempt
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }
              >
                {builderStatus === 'correct'
                  ? builderWasAssistedInAttempt
                    ? 'Assisted Practice'
                    : 'Solved Unaided'
                  : builderStatus === 'skipped'
                    ? 'Skipped'
                    : 'Not Solved'}
              </strong>
            </span>
            <span className="text-slate-400">
              Mission {qIndex + 1} of {questions.length}
              {missionHintsUsedCount > 0 || (effectiveCurrentMissionHintUsed && selectedOpt === null)
                ? ` · Hints used: ${missionHintsUsedCount + (effectiveCurrentMissionHintUsed && selectedOpt === null ? 1 : 0)}`
                : ''}
            </span>
          </div>

          {(effectiveCurrentMissionHintUsed || effectiveCurrentMissionPreviouslyWrong) &&
            selectedOpt === null && (
              <div
                data-testid="mission-assistance-status"
                className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3 py-2 text-[11px] font-semibold text-amber-200"
              >
                {effectiveCurrentMissionHintUsed
                  ? 'Prior hint recorded on this mission item — this mission counts as assisted practice.'
                  : 'Prior incorrect submission recorded on this mission item — answering now counts as assisted practice.'}
              </div>
            )}

          <div className="rounded-xl bg-sky-500/10 border border-sky-400/20 p-3.5 text-xs text-sky-100 leading-relaxed">
            <strong className="text-sky-300">Real-Life Mission: </strong>
            {currentQ.scenario}
          </div>

          <h4 className="text-lg font-bold text-white leading-snug">{currentQ.prompt}</h4>

          {currentQ.formula && (
            <div className="rounded-xl bg-slate-950/80 border border-white/10 px-4 py-2.5 text-center text-amber-200 overflow-x-auto">
              <MathFormula math={currentQ.formula} />
            </div>
          )}

          {renderVisualCue(currentQ)}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQ.options.map((opt, idx) => {
              const isSelected = selectedOpt === idx;
              const isCorrectChoice = idx === currentQ.correctIndex;
              let style = 'bg-slate-900/80 hover:bg-slate-800 border-white/12 text-slate-100';
              if (selectedOpt !== null) {
                if (isCorrectChoice) {
                  style = 'bg-emerald-500/20 border-emerald-400 text-emerald-100 shadow-lg shadow-emerald-500/15';
                } else if (isSelected) {
                  style = 'bg-rose-500/20 border-rose-400 text-rose-100';
                } else {
                  style = 'bg-slate-950/50 border-white/5 text-slate-500';
                }
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={selectedOpt !== null}
                  onClick={() => handleSelectOption(idx)}
                  className={`p-3.5 rounded-xl border text-left text-sm font-semibold transition flex items-center gap-3 cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-amber-300 ${style}`}
                >
                  <span className="w-7 h-7 rounded-lg bg-white/8 flex items-center justify-center text-xs font-bold shrink-0">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {showHint && selectedOpt === null && (
            <div
              data-testid="mission-hint-box"
              className="rounded-xl bg-amber-500/12 border border-amber-400/30 p-3 text-xs text-amber-100 space-y-1"
            >
              <div className="flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{currentQ.hint}</span>
              </div>
              <div className="text-[11px] text-amber-300/90 pl-6 font-semibold">
                Mission hint recorded: this mission counts as assisted practice rather than independent mastery.
              </div>
            </div>
          )}

          {selectedOpt !== null && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-xl p-3.5 text-xs leading-relaxed border ${
                answeredCorrect
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                  : 'bg-amber-500/15 border-amber-400/35 text-amber-100'
              }`}
            >
              <div className="font-bold mb-1 flex items-center gap-1.5">
                {answeredCorrect ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" aria-hidden="true" />
                    <span>
                      {lastMissionAssistedKind === 'hint'
                        ? `Correct with Recorded Mentor Hint (+${MASTERY_REWARDS.ASSISTED_MISSION_SCORE} Assisted Practice pts)`
                        : lastMissionAssistedKind === 'previously_wrong'
                          ? `Correct after Prior Wrong Attempt (+${MASTERY_REWARDS.ASSISTED_MISSION_SCORE} Assisted Practice pts)`
                          : 'Brilliant Independent Thinking!'}
                    </span>
                  </>
                ) : (
                  <>
                    <Lightbulb className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    <span>Not Quite — Here’s the Insight:</span>
                  </>
                )}
              </div>
              <p>{currentQ.explanation}</p>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            {selectedOpt === null ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTick();
                  if (!showHint) {
                    setCurrentMissionHintUsed(true);
                    onRecordMissionHint(variantKind, currentQ.id);
                  }
                  setShowHint((h) => !h);
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/30 text-xs font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                {showHint ? 'Hide Hint' : 'Ask Mentor for a Hint'}
              </button>
            ) : (
              <div />
            )}

            {selectedOpt !== null && (
              <button
                type="button"
                onClick={advanceQuestion}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-slate-950 font-bold text-sm flex items-center gap-2 cursor-pointer shadow-lg shadow-amber-500/25 hover:brightness-110 transition focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                {qIndex + 1 < questions.length
                  ? 'Next Mission'
                  : projectedEval.assessedStars >= 1 && !projectedEval.wasAssisted
                    ? 'Claim Mastery Stars'
                    : 'Review Challenge Results'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const MiniSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, onChange }) => {
  const id = useId();
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-slate-300">
        <label htmlFor={id}>{label}</label>
        <span className="font-mono-math text-emerald-300 font-bold">{value}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          soundEngine.playTick();
          onChange(Number(e.target.value));
        }}
        className="lumina-slider w-full focus-visible:outline-2 focus-visible:outline-amber-300"
      />
    </div>
  );
};
