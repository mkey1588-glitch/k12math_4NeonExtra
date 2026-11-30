import React, { useEffect, useId, useRef, useState } from 'react';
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
} from 'lucide-react';
import type {
  BuilderAttemptStatus,
  ChallengeEvidenceInput,
  ChallengeEvidenceRecord,
  ConceptNode,
  InteractiveQuestion,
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
import { MASTERY_REWARDS, evaluateAssessedStars } from '../domain/progressEngine';

interface GameChallengeArenaProps {
  concept: ConceptNode;
  onSubmitEvidence: (input: ChallengeEvidenceInput) => ChallengeEvidenceRecord;
}

function makeAttemptId(conceptId: string): string {
  return `${conceptId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const GameChallengeArena: React.FC<GameChallengeArenaProps> = ({
  concept,
  onSubmitEvidence,
}) => {
  const { builderTask, questions } = concept.challenge;
  const stageMeta = COGNITIVE_STAGES[concept.stage];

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

  // Mission round state
  const [qIndex, setQIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [answeredCorrect, setAnsweredCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [missionCorrectCount, setMissionCorrectCount] = useState(0);
  const [submittedRecord, setSubmittedRecord] = useState<ChallengeEvidenceRecord | null>(null);

  const submittedAttemptRef = useRef<string | null>(null);

  const resetArena = (nextConceptId = concept.id, nextInitial = concept.challenge.builderTask.initial) => {
    const newId = makeAttemptId(nextConceptId);
    submittedAttemptRef.current = null;
    setAttemptId(newId);
    setPhase('builder');
    setBuilderState({ ...(nextInitial ?? {}) });
    setBuilderStatus('not_attempted');
    setBuilderFeedback(null);
    setFractionFeedbackKind(null);
    setShowHint(false);
    setQIndex(0);
    setSelectedOpt(null);
    setAnsweredCorrect(null);
    setScore(0);
    setStreak(0);
    setMissionCorrectCount(0);
    setSubmittedRecord(null);
  };

  useEffect(() => {
    resetArena(concept.id, concept.challenge.builderTask.initial);
  }, [concept.id]);

  const builderSolved = builderStatus === 'correct';

  const checkBuilder = () => {
    if (builderSolved) return;
    const mode = builderTask.mode;
    const t = builderTask.targets;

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
      setFractionFeedbackKind(res.status);
      setBuilderFeedback(res.message);
      if (res.passed) {
        soundEngine.playSuccess(2);
        setBuilderStatus('correct');
        setScore((s) => s + MASTERY_REWARDS.BUILDER_SCORE);
        setStreak(1);
      } else {
        soundEngine.playGentleNudge();
        setBuilderStatus('incorrect');
      }
      return;
    }

    let pass = false;
    if (mode === 'ten-frame' || mode === 'count') {
      pass = Math.round(builderState.count ?? 0) === t.count;
    } else if (mode === 'array') {
      const r = Math.round(builderState.rows ?? 1);
      const c = Math.round(builderState.cols ?? 1);
      pass = (r === t.rows && c === t.cols) || (r === t.cols && c === t.rows);
    } else if (mode === 'balance') {
      pass = Math.abs((builderState.x ?? 0) - t.x) < 0.05;
    } else if (mode === 'line-match' || mode === 'derivative-match') {
      pass =
        Math.abs((builderState.m ?? 0) - t.m) < 0.05 &&
        Math.abs((builderState.b ?? 0) - t.b) < 0.05;
    } else if (mode === 'parabola-match') {
      pass =
        Math.abs((builderState.a ?? 1) - t.a) < 0.05 &&
        Math.abs((builderState.h ?? 0) - t.h) < 0.05 &&
        Math.abs((builderState.k ?? 0) - t.k) < 0.05;
    } else if (mode === 'wave-match') {
      pass =
        Math.abs((builderState.amp ?? 1) - t.amp) < 0.05 &&
        Math.abs((builderState.freq ?? 1) - t.freq) < 0.05;
    }

    if (pass) {
      soundEngine.playSuccess(2);
      setBuilderStatus('correct');
      setBuilderFeedback(builderTask.successNote);
      setScore((s) => s + MASTERY_REWARDS.BUILDER_SCORE);
      setStreak(1);
    } else {
      soundEngine.playGentleNudge();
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
    setPhase('questions');
  };

  const handleSelectOption = (idx: number) => {
    if (selectedOpt !== null) return;
    const q = questions[qIndex];
    setSelectedOpt(idx);
    const isRight = idx === q.correctIndex;
    setAnsweredCorrect(isRight);
    if (isRight) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setMissionCorrectCount((c) => c + 1);
      setScore(
        (s) => s + MASTERY_REWARDS.MISSION_BASE_SCORE + nextStreak * MASTERY_REWARDS.STREAK_BONUS_STEP
      );
      soundEngine.playSuccess(nextStreak);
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
    } else {
      if (submittedAttemptRef.current !== attemptId) {
        submittedAttemptRef.current = attemptId;
        const record = onSubmitEvidence({
          attemptId,
          builderStatus,
          missionCorrectCount,
          missionTotalCount: questions.length,
          score,
        });
        setSubmittedRecord(record);
        if (record.assessedStars >= 1) {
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

  // CHALLENGE RESULT SCREEN (Clearly separates Completion, Practice Rewards & Assessed Mastery!)
  if (phase === 'result' && submittedRecord) {
    const rec = submittedRecord;
    const isMastered = rec.outcome === 'mastered';
    const isPracticeOnly = rec.outcome === 'practice_only';
    const builderLabel =
      rec.builderStatus === 'correct'
        ? 'Solved (+150)'
        : rec.builderStatus === 'skipped'
          ? 'Skipped (0)'
          : 'Not Solved (0)';

    return (
      <section
        aria-label="Challenge result summary"
        data-testid="challenge-result-panel"
        className={`glass-card rounded-3xl p-6 sm:p-8 text-center space-y-5 max-w-2xl mx-auto border ${
          isMastered ? 'border-amber-400/35' : 'border-slate-500/35'
        }`}
      >
        <div
          className={`inline-flex items-center justify-center w-18 h-18 rounded-3xl border mx-auto shadow-lg ${
            isMastered
              ? 'bg-amber-400/15 border-amber-400/40 shadow-amber-500/20'
              : 'bg-slate-800/80 border-slate-500/40'
          }`}
        >
          {isMastered ? (
            <Trophy className="w-9 h-9 text-amber-300" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-9 h-9 text-slate-300" aria-hidden="true" />
          )}
        </div>

        <div>
          <h3 className="text-2xl font-bold text-white">
            {rec.assessedStars === 3
              ? 'Full Assessed Mastery Achieved!'
              : isMastered
                ? 'Assessed Mastery Earned!'
                : isPracticeOnly
                  ? 'Practice Attempt Recorded — More Evidence Needed'
                  : 'Attempt Complete — No Mastery Awarded'}
          </h3>
          <p className="text-sm text-slate-300 mt-1.5">
            {isMastered ? (
              <>
                You demonstrated verified mastery on <strong className="text-amber-200">{concept.title}</strong> with{' '}
                <strong>{rec.totalCorrect}/{rec.totalItems}</strong> correct responses.
              </>
            ) : isPracticeOnly ? (
              <>
                You got <strong>{rec.totalCorrect}/{rec.totalItems}</strong> right on{' '}
                <strong className="text-sky-200">{concept.title}</strong>. Earn at least 2/{rec.totalItems} to unlock assessed mastery stars.
              </>
            ) : (
              <>
                No correct mathematical evidence was recorded (0/{rec.totalItems}). Zero mastery stars and zero mastery XP were awarded.
              </>
            )}
          </p>
        </div>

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

        {/* Structured Outcome Breakdown: Completion vs Practice vs Assessed Mastery */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-left">
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Builder</div>
            <div data-testid="result-builder-status" className="text-sm font-bold text-white mt-0.5">
              {builderLabel}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Missions</div>
            <div data-testid="result-mission-count" className="text-sm font-bold text-sky-200 mt-0.5">
              {rec.missionCorrectCount} / {rec.missionTotalCount} Correct
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Arena Score</div>
            <div data-testid="result-score" className="text-lg font-extrabold text-amber-300 font-mono-math">
              {rec.score}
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

        {isMastered && !rec.firstMasteryBonusAwarded && (
          <p className="text-xs text-slate-400">
            First-mastery bonus already claimed on an earlier run. Only new star tiers or higher scores earn additional mastery XP.
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.playTick();
            resetArena();
          }}
          className="px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-sm font-bold text-white inline-flex items-center gap-2 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          {rec.assessedStars === 3 ? 'Replay Challenge' : 'Try Again for Higher Mastery'}
        </button>
      </section>
    );
  }

  const currentQ = questions[qIndex];
  const projectedEval = evaluateAssessedStars({
    builderStatus,
    missionCorrectCount,
    missionTotalCount: questions.length,
    score,
  });

  return (
    <div className="space-y-4">
      {/* Arena Header Bar */}
      <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <StageCompanion stage={concept.stage} size="sm" />
          <div>
            <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
              {concept.challenge.arenaTitle}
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

      {/* PHASE 1: TACTILE INTERACTIVE MANIPULATIVE CHALLENGE */}
      {phase === 'builder' && (
        <div className="glass-card rounded-2xl p-5 space-y-4 border border-white/12">
          <div className="space-y-1">
            <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Hands-On Interactive Challenge
            </div>
            <h4 className="text-lg font-bold text-white">{builderTask.instruction}</h4>
            <p className="text-xs text-slate-400">{builderTask.storyContext}</p>
          </div>

          {renderInteractiveBuilder()}

          {showHint && (
            <div className="rounded-xl bg-amber-500/12 border border-amber-400/30 p-3 text-xs text-amber-100 flex items-start gap-2">
              <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>{stageMeta.mentorName}’s Hint:</strong> {builderTask.hint}
              </span>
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
              <span>{builderFeedback}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playTick();
                setShowHint((h) => !h);
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/30 text-xs font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
              {showHint ? 'Hide Hint Crystal' : 'Hint Crystal'}
            </button>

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
              <strong className={builderStatus === 'correct' ? 'text-emerald-300' : 'text-amber-300'}>
                {builderStatus === 'correct' ? 'Solved' : builderStatus === 'skipped' ? 'Skipped' : 'Not Solved'}
              </strong>
            </span>
            <span className="text-slate-400">
              Mission {qIndex + 1} of {questions.length}
            </span>
          </div>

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
            <div className="rounded-xl bg-amber-500/12 border border-amber-400/30 p-3 text-xs text-amber-100 flex items-start gap-2">
              <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{currentQ.hint}</span>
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
                    <span>Brilliant Thinking!</span>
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
                  : projectedEval.assessedStars >= 1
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
