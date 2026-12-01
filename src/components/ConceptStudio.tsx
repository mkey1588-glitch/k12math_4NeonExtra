import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Box,
  PlayCircle,
  Gamepad2,
  Sparkles,
  Lightbulb,
  GitBranch,
  Star,
  CheckCircle2,
  Compass,
  Eye,
  Sigma,
  Hand,
} from 'lucide-react';
import type {
  BuilderSubmissionSnapshot,
  ChallengeEvidenceInput,
  ChallengeEvidenceRecord,
  ChallengeVariantKind,
  ConceptNode,
  ExplanationLens,
  GameProgressState,
  MissionSubmissionSnapshot,
} from '../types/curriculum';
import { COGNITIVE_STAGES, MATH_DOMAINS } from '../data/stagesAndDomains';
import {
  CONCEPT_BY_ID,
  getAllCrossLinks,
  getDirectUnlocks,
  isConceptUnlocked,
} from '../data/curriculumIndex';
import { getConceptAssessedStars, summarizeVariantItemHistory } from '../domain/progressEngine';
import {
  getAssistanceTags,
  getOutcomeLabel,
  getProvenanceLabel,
  getVariantHistoryTags,
} from '../domain/evidenceFormat';
import { soundEngine } from '../audio/soundEngine';
import { MathFormula } from './MathFormula';
import { StageCompanion } from './StageCompanion';
import { SpatialLab3D } from './SpatialLab3D';
import { MotionStudio2D } from './MotionStudio2D';
import { GameChallengeArena } from './GameChallengeArena';

interface ConceptStudioProps {
  concept: ConceptNode;
  progress: GameProgressState;
  onBack: () => void;
  onJumpConcept: (concept: ConceptNode) => void;
  onMarkLens: (conceptId: string, lens: ExplanationLens) => void;
  onMarkLab: (conceptId: string, kind: '3d' | '2d') => void;
  onRecordBuilderHint: (conceptId: string, variantKind: ChallengeVariantKind) => void;
  onRecordBuilderCheck: (
    conceptId: string,
    variantKind: ChallengeVariantKind,
    snapshot: BuilderSubmissionSnapshot
  ) => void;
  onRecordMissionHint: (
    conceptId: string,
    variantKind: ChallengeVariantKind,
    questionId: string
  ) => void;
  onRecordMissionSubmission: (
    conceptId: string,
    variantKind: ChallengeVariantKind,
    questionId: string,
    submission: MissionSubmissionSnapshot
  ) => void;
  onSubmitChallengeEvidence: (
    conceptId: string,
    input: ChallengeEvidenceInput
  ) => ChallengeEvidenceRecord;
}

type StudioTab = 'lenses' | 'motion2d' | 'lab3d' | 'challenge';

const LENS_META: Record<
  ExplanationLens,
  { label: string; badge: string; desc: string; icon: React.ReactNode; activeStyle: string }
> = {
  concrete: {
    label: 'Concrete & Real-Life',
    badge: 'Hands-On Story',
    desc: 'Everyday scenarios, tangible metaphors & practical examples',
    icon: <Hand className="w-4 h-4" aria-hidden="true" />,
    activeStyle: 'bg-emerald-500/20 border-emerald-400 text-emerald-200',
  },
  visual: {
    label: 'Visual & Spatial',
    badge: 'Mental Model',
    desc: 'Pictures, diagrams, geometric intuition & visual patterns',
    icon: <Eye className="w-4 h-4" aria-hidden="true" />,
    activeStyle: 'bg-sky-500/20 border-sky-400 text-sky-200',
  },
  formal: {
    label: 'Pattern & Symbolic',
    badge: 'Deep Structure',
    desc: 'Why it always works — formulas, rules & bridges to higher math',
    icon: <Sigma className="w-4 h-4" aria-hidden="true" />,
    activeStyle: 'bg-amber-500/20 border-amber-400 text-amber-200',
  },
};

export const ConceptStudio: React.FC<ConceptStudioProps> = ({
  concept,
  progress,
  onBack,
  onJumpConcept,
  onMarkLens,
  onMarkLab,
  onRecordBuilderHint,
  onRecordBuilderCheck,
  onRecordMissionHint,
  onRecordMissionSubmission,
  onSubmitChallengeEvidence,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('lenses');
  const [activeLens, setActiveLens] = useState<ExplanationLens>('concrete');

  // Reset active lens cleanly on concept switch WITHOUT passively awarding XP on mount!
  useEffect(() => {
    setActiveLens('concrete');
  }, [concept.id]);

  const stageMeta = COGNITIVE_STAGES[concept.stage];
  const domainMeta = MATH_DOMAINS[concept.domain];
  const conceptProg = progress.concepts[concept.id];
  const stars = getConceptAssessedStars(progress, concept.id);
  const completedLenses = conceptProg?.completedLenses ?? [];
  const directUnlocks = getDirectUnlocks(concept.id);
  const crossLinks = getAllCrossLinks(concept.id);
  const primaryHistory = summarizeVariantItemHistory(progress, concept.id, 'primary');
  const freshHistory = summarizeVariantItemHistory(progress, concept.id, 'fresh');
  const provenanceLabel = getProvenanceLabel(conceptProg?.provenance);
  const hasPreSubmissionAssistance = primaryHistory.hasAnyAssistance || freshHistory.hasAnyAssistance;

  const currentExplanation = concept.explanations[activeLens];

  const switchLens = (lens: ExplanationLens) => {
    soundEngine.playPop(lens === 'concrete' ? 1 : lens === 'visual' ? 3 : 5);
    setActiveLens(lens);
    onMarkLens(concept.id, lens);
  };

  const switchTab = (tab: StudioTab) => {
    soundEngine.playTick();
    setActiveTab(tab);
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Top Concept Studio Banner */}
      <div className="glass-panel rounded-3xl p-5 border border-white/14">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <button
              type="button"
              aria-label="Back to K–12 Universe"
              onClick={() => {
                soundEngine.playTick();
                onBack();
              }}
              className="mt-1 p-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-white/12 text-slate-200 cursor-pointer transition shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <StageCompanion stage={concept.stage} size="md" className="hidden sm:flex" />

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${stageMeta.badgeBg}`}>
                  Grade {concept.grade} · {stageMeta.name} ({stageMeta.ageRange})
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border border-white/10"
                  style={{ color: domainMeta.colorHex, backgroundColor: `${domainMeta.colorHex}18` }}
                >
                  {domainMeta.name}
                </span>
                <span className="text-[11px] text-slate-400 hidden md:inline">
                  {stageMeta.piagetStage}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1.5 leading-tight">
                {concept.title}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl">
                <strong className="text-amber-300">Big Question:</strong> {concept.essentialQuestion}
              </p>
            </div>
          </div>

          {/* Right: Formula Spotlight & Assessed Star Progress */}
          <div className="flex flex-col items-end gap-2">
            <div
              data-testid="studio-assessed-stars"
              className="flex items-center gap-1.5 bg-slate-950/70 px-3 py-1.5 rounded-xl border border-white/10"
            >
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  aria-hidden="true"
                  className={`w-4 h-4 ${
                    s <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                  }`}
                />
              ))}
              <span className="text-xs font-bold text-slate-200 ml-1">{stars}/3 Assessed Stars</span>
            </div>
            {(conceptProg?.lastEvidence || hasPreSubmissionAssistance || provenanceLabel) && (
              <div
                data-testid="studio-evidence-badge"
                className={`px-3 py-1 rounded-xl text-[11px] font-semibold border max-w-xs text-right ${
                  conceptProg?.hasIndependentFullMastery
                    ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                    : conceptProg?.lastEvidence?.wasAssisted || hasPreSubmissionAssistance
                      ? 'bg-amber-500/12 border-amber-400/35 text-amber-200'
                      : 'bg-slate-900/80 border-white/12 text-slate-300'
                }`}
              >
                {conceptProg?.hasIndependentFullMastery
                  ? provenanceLabel
                    ? `Independent Mastery · ${provenanceLabel}`
                    : 'Independent Full Mastery Verified'
                  : conceptProg?.lastEvidence
                    ? conceptProg.lastEvidence.wasAssisted
                      ? `Assisted: ${getAssistanceTags(conceptProg.lastEvidence, concept.challenge.builderTask.mode).join(' · ')}`
                      : getOutcomeLabel(
                          conceptProg.lastEvidence.outcome,
                          conceptProg.lastEvidence.assessedStars
                        )
                    : hasPreSubmissionAssistance
                      ? `Recorded Item Evidence: ${[
                          primaryHistory.hasAnyAssistance
                            ? getVariantHistoryTags(primaryHistory, concept.challenge.builderTask.mode).join(' · ')
                            : null,
                          freshHistory.hasAnyAssistance
                            ? `Fresh: ${getVariantHistoryTags(freshHistory, concept.challenge.builderTask.mode).join(' · ')}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' | ')}`
                      : provenanceLabel}
              </div>
            )}
            <div className="px-4 py-1.5 rounded-xl bg-slate-950/80 border border-amber-400/20 text-amber-200 text-sm">
              <MathFormula math={concept.formulaSpotlight} />
            </div>
          </div>
        </div>

        {/* 4 Multi-Dimensional Learning Mode Tabs */}
        <div role="tablist" aria-label="Concept learning modes" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-5">
          {[
            {
              id: 'lenses' as const,
              label: '3 Cognitive Lenses',
              sub: `${completedLenses.length}/3 reviewed`,
              icon: <BookOpen className="w-4 h-4" aria-hidden="true" />,
              done: completedLenses.length === 3,
            },
            {
              id: 'motion2d' as const,
              label: '2D Motion Studio',
              sub: 'Interactive animation',
              icon: <PlayCircle className="w-4 h-4" aria-hidden="true" />,
              done: Boolean(conceptProg?.explored2D),
            },
            {
              id: 'lab3d' as const,
              label: '3D Spatial Lab',
              sub: 'Live Three.js model',
              icon: <Box className="w-4 h-4" aria-hidden="true" />,
              done: Boolean(conceptProg?.explored3D),
            },
            {
              id: 'challenge' as const,
              label: 'Game Challenge',
              sub: conceptProg?.hasIndependentFullMastery
                ? '3★ independent mastery'
                : conceptProg?.lastEvidence?.wasAssisted
                  ? `${stars}★ · assisted recorded`
                  : stars > 0
                    ? `${stars}★ assessed`
                    : 'Play & prove mastery',
              icon: <Gamepad2 className="w-4 h-4" aria-hidden="true" />,
              done: stars >= 1,
            },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchTab(tab.id)}
                className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-amber-300 ${
                  active
                    ? 'bg-gradient-to-br from-amber-400/20 via-sky-500/15 to-violet-500/15 border-amber-400/60 shadow-lg shadow-amber-500/10'
                    : 'bg-slate-900/65 hover:bg-slate-800/80 border-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`p-2 rounded-xl ${
                      active ? 'bg-amber-400 text-slate-950' : 'bg-white/8 text-slate-300'
                    }`}
                  >
                    {tab.icon}
                  </div>
                  <div>
                    <div className={`text-sm font-bold ${active ? 'text-white' : 'text-slate-200'}`}>
                      {tab.label}
                    </div>
                    <div className="text-[11px] text-slate-400">{tab.sub}</div>
                  </div>
                </div>
                {tab.done && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* MAIN STUDIO WORKSPACE */}
      {activeTab === 'lenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-4">
          <div className="glass-panel rounded-3xl p-4 space-y-3 h-fit">
            <div className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5 px-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              Explain It Another Way
            </div>
            <p className="text-[11px] text-slate-400 px-1 leading-relaxed">
              Every child thinks differently! Select any of the 3 Bruner CPA cognitive lenses to inspect this topic from another perspective:
            </p>
            {(['concrete', 'visual', 'formal'] as ExplanationLens[]).map((lens) => {
              const meta = LENS_META[lens];
              const isAct = activeLens === lens;
              const visited = completedLenses.includes(lens);
              return (
                <button
                  key={lens}
                  type="button"
                  aria-pressed={isAct}
                  onClick={() => switchLens(lens)}
                  className={`w-full p-3.5 rounded-2xl border text-left transition cursor-pointer space-y-1 focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    isAct
                      ? meta.activeStyle
                      : 'bg-slate-900/65 hover:bg-slate-800/80 border-white/10 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-bold text-sm">
                      {meta.icon}
                      {meta.label}
                    </span>
                    {visited && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />}
                  </div>
                  <div className="text-[11px] opacity-80">{meta.desc}</div>
                </button>
              );
            })}

            <div className="pt-2 border-t border-white/10 space-y-2">
              <button
                type="button"
                onClick={() => switchTab('lab3d')}
                className="w-full py-2.5 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-bold text-sky-200 flex items-center justify-center gap-2 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <Box className="w-4 h-4" aria-hidden="true" /> Launch 3D Interactive Lab
              </button>
              <button
                type="button"
                onClick={() => switchTab('challenge')}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <Gamepad2 className="w-4 h-4" aria-hidden="true" /> Play Challenge Arena
              </button>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  {LENS_META[activeLens].badge} · Tailored for {stageMeta.grades}
                </span>
                <h2 className="text-2xl font-bold text-white mt-0.5">{currentExplanation.title}</h2>
                <p className="text-sm text-slate-300 mt-0.5">{currentExplanation.tagline}</p>
              </div>
              {!completedLenses.includes(activeLens) && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSuccess(1);
                    onMarkLens(concept.id, activeLens);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-xs font-bold cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  Mark Lens Reviewed (+10 Practice XP)
                </button>
              )}
            </div>

            <div className="rounded-2xl bg-gradient-to-r from-slate-900/90 to-slate-800/60 border border-white/12 p-4 flex items-start gap-3.5">
              <StageCompanion stage={concept.stage} size="sm" />
              <div>
                <div className="text-xs font-bold text-amber-300">
                  {stageMeta.mentorName} ({stageMeta.mentorTitle})
                </div>
                <p className="text-sm text-slate-100 mt-1 italic leading-relaxed">
                  “{currentExplanation.mentorQuote}”
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <Compass className="w-4 h-4" aria-hidden="true" /> Real-Life Scenario
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed bg-slate-950/60 border border-white/8 rounded-2xl p-4">
                {currentExplanation.storyScenario}
              </p>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Step-by-Step Discovery
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {currentExplanation.keySteps.map((st, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white/5 border border-white/10 p-4 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-extrabold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className="text-sm font-bold text-white">{st.label}</span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{st.detail}</p>
                    </div>
                    {st.formula && (
                      <div className="mt-2 rounded-lg bg-slate-950/80 border border-white/10 px-2.5 py-1.5 text-center text-amber-200 text-xs">
                        <MathFormula math={st.formula} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-violet-300">
                Where You’ll See This in Real Life
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentExplanation.realLifeExamples.map((ex, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-violet-500/8 border border-violet-400/20 px-3.5 py-2.5 text-xs text-slate-200 flex items-start gap-2"
                  >
                    <span className="text-violet-300 font-bold mt-0.5">✦</span>
                    <span className="leading-relaxed">{ex}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-rose-500/15 border border-amber-400/35 p-4 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  Eureka Insight
                </div>
                <p className="text-sm text-amber-50 font-medium mt-0.5 leading-relaxed">
                  {currentExplanation.ahaInsight}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'motion2d' && (
        <MotionStudio2D concept={concept} onInteracted={() => onMarkLab(concept.id, '2d')} />
      )}

      {activeTab === 'lab3d' && (
        <SpatialLab3D concept={concept} onInteracted={() => onMarkLab(concept.id, '3d')} />
      )}

      {activeTab === 'challenge' && (
        <GameChallengeArena
          concept={concept}
          profileMode={progress.profileMode}
          conceptProgress={conceptProg}
          lastEvidence={conceptProg?.lastEvidence}
          hasIndependentFullMastery={Boolean(conceptProg?.hasIndependentFullMastery)}
          primaryExposedWithHelp={Boolean(conceptProg?.primaryExposedWithHelp)}
          onRecordBuilderHint={(variantKind) => onRecordBuilderHint(concept.id, variantKind)}
          onRecordBuilderCheck={(variantKind, snapshot) =>
            onRecordBuilderCheck(concept.id, variantKind, snapshot)
          }
          onRecordMissionHint={(variantKind, questionId) =>
            onRecordMissionHint(concept.id, variantKind, questionId)
          }
          onRecordMissionSubmission={(variantKind, questionId, submission) =>
            onRecordMissionSubmission(concept.id, variantKind, questionId, submission)
          }
          onSubmitEvidence={(input) => onSubmitChallengeEvidence(concept.id, input)}
        />
      )}

      {/* BOTTOM LOGICAL DEPENDENCY & INTERCONNECTION NAVIGATOR */}
      <div className="glass-panel rounded-3xl p-5 border border-white/10">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-300 mb-3">
          <GitBranch className="w-4 h-4" aria-hidden="true" />
          Connected Topics in the K–12 Knowledge Web
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-2xl bg-slate-950/60 border border-sky-400/20 p-3.5 space-y-2">
            <div className="font-bold text-sky-300">← Built Upon (Prerequisites)</div>
            {concept.prerequisites.length === 0 ? (
              <div className="text-slate-400">Foundational Kindergarten Root Concept!</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {concept.prerequisites.map((pid) => {
                  const p = CONCEPT_BY_ID[pid];
                  if (!p) return null;
                  const met = getConceptAssessedStars(progress, pid) >= 1;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => {
                        soundEngine.playPortalOpen();
                        onJumpConcept(p);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer transition ${
                        met
                          ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/35 text-emerald-100'
                          : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/30 text-sky-100'
                      }`}
                    >
                      G{p.grade}: {p.shortTitle} {met ? '✓' : ''}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-slate-950/60 border border-amber-400/20 p-3.5 space-y-2">
            <div className="font-bold text-amber-300">→ Powers Next (Unlocks)</div>
            {directUnlocks.length === 0 ? (
              <div className="text-amber-200/80">Capstone Grade 12 Summit!</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {directUnlocks.map((u) => {
                  const ok = isConceptUnlocked(u.id, progress);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        if (ok) {
                          soundEngine.playPortalOpen();
                          onJumpConcept(u);
                        } else {
                          soundEngine.playGentleNudge();
                        }
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer transition ${
                        ok
                          ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/30 text-amber-100'
                          : 'bg-slate-800/70 border-white/10 text-slate-500'
                      }`}
                    >
                      G{u.grade}: {u.shortTitle}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-slate-950/60 border border-rose-400/20 p-3.5 space-y-2">
            <div className="font-bold text-rose-300">✦ Surprising Cross-Grade Bridges</div>
            {crossLinks.length === 0 ? (
              <div className="text-slate-400">Connects seamlessly through its main prerequisite stream!</div>
            ) : (
              <div className="space-y-1.5">
                {crossLinks.slice(0, 2).map((cl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      soundEngine.playPortalOpen();
                      onJumpConcept(cl.node);
                    }}
                    className="w-full text-left p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/20 cursor-pointer transition"
                  >
                    <div className="font-bold text-rose-200">
                      G{cl.node.grade}: {cl.node.shortTitle}
                    </div>
                    <div className="text-[11px] text-slate-300 line-clamp-2">{cl.relation}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
