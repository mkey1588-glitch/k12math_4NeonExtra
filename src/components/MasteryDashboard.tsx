import React from 'react';
import {
  Award,
  Star,
  Sparkles,
  Compass,
  ArrowRight,
  Layers,
  CheckCircle2,
  FlaskConical,
  UserCheck,
  RotateCcw,
} from 'lucide-react';
import type { ConceptNode, GameProgressState, ProfileMode } from '../types/curriculum';
import { ALL_CONCEPTS, CONCEPT_BY_ID, getRecommendedNextConcepts } from '../data/curriculumIndex';
import {
  COGNITIVE_STAGES,
  DOMAIN_ORDER,
  MATH_DOMAINS,
  STAGE_ORDER,
  getRankForXp,
} from '../data/stagesAndDomains';
import { getConceptAssessedStars, summarizeVariantItemHistory } from '../domain/progressEngine';
import {
  getAssistanceTags,
  getOutcomeLabel,
  getProvenanceLabel,
  getVariantHistoryTags,
} from '../domain/evidenceFormat';
import { StageCompanion } from './StageCompanion';
import { soundEngine } from '../audio/soundEngine';

interface MasteryDashboardProps {
  progress: GameProgressState;
  totalStars: number;
  masteredCount: number;
  totalAttempts: number;
  onSelectConcept: (c: ConceptNode) => void;
  onSwitchProfileMode: (mode: ProfileMode) => void;
  onResetDemoProfile: () => void;
}

const BADGE_CATALOG = [
  { id: 'first-spark', title: 'First Assessed Mastery', desc: 'Earned your first verified mastery star' },
  { id: 'multi-lens-thinker', title: 'Multi-Lens Thinker', desc: 'Reviewed Concrete, Visual & Formal lenses on a topic' },
  { id: 'spatial-sculptor', title: '3D Spatial Sculptor', desc: 'Manipulated an interactive Three.js 3D Math Lab' },
  { id: 'motion-watcher', title: 'Motion Visualist', desc: 'Interacted with a 2D Motion Studio visualization' },
  {
    id: 'perfect-constellation',
    title: '3-Star Independent Mastery',
    desc: 'Earned 3/3 Assessed Stars independently with zero hints or builder corrections',
  },
  { id: 'k12-voyager', title: 'K–12 Voyager', desc: 'Mastered 5 or more concepts with verified stars' },
  { id: 'grand-architect', title: 'Grand Lumina Architect', desc: 'Mastered 12+ concepts across domains' },
];

export const MasteryDashboard: React.FC<MasteryDashboardProps> = ({
  progress,
  totalStars,
  masteredCount,
  totalAttempts,
  onSelectConcept,
  onSwitchProfileMode,
  onResetDemoProfile,
}) => {
  const { current: rank, next: nextRank } = getRankForXp(progress.xp);
  const recommended = getRecommendedNextConcepts(progress);
  const maxStars = ALL_CONCEPTS.length * 3;
  const xpPct = nextRank
    ? Math.min(100, Math.round(((progress.xp - rank.minXp) / (nextRank.minXp - rank.minXp)) * 100))
    : 100;
  const isDemo = progress.profileMode === 'demo';

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Scholar Banner */}
      <div className="glass-panel rounded-3xl p-6 grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 items-center border border-white/12">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-xs font-bold text-amber-300">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              Cognitive Mastery & Educator Atlas
            </span>
            <span
              data-testid="dashboard-profile-badge"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                isDemo
                  ? 'bg-violet-500/20 border-violet-400/40 text-violet-200'
                  : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
              }`}
            >
              {isDemo ? (
                <>
                  <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" /> Sample Demo Profile
                </>
              ) : (
                <>
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" /> Learner Profile
                </>
              )}
            </span>
          </div>

          <h1 className="text-3xl font-bold text-white">
            {rank.icon} {rank.title}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Assessed mastery stars require verified independent mathematical evidence across all{' '}
            <strong>39 K–12 topics</strong>. Assisted practice, exploration, and incomplete attempts are tracked separately.
          </p>

          {/* XP Progress & Practice vs Mastery Split */}
          <div className="space-y-1.5 pt-1 max-w-lg">
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span data-testid="dashboard-xp" className="font-mono-math text-sky-300 font-bold">
                {progress.xp} XP Total ({progress.masteryXp} Mastery · {progress.practiceXp} Practice)
              </span>
              <span className="text-slate-400">
                {nextRank ? `${nextRank.minXp - progress.xp} XP to ${nextRank.title}` : 'Maximum Scholar Rank!'}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-amber-400 to-rose-400 rounded-full transition-all"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          {/* Separate Demo Showcase Profile Switcher */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {isDemo ? (
              <>
                <button
                  type="button"
                  onClick={() => onSwitchProfileMode('learner')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer hover:brightness-110 transition focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  Switch to Learner Profile
                </button>
                <button
                  type="button"
                  onClick={onResetDemoProfile}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Demo Data
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onSwitchProfileMode('demo')}
                className="px-3.5 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                Explore Sample Demo Profile (Isolated)
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
          <div className="rounded-2xl bg-slate-950/75 border border-amber-400/25 p-4 text-center">
            <Star className="w-5 h-5 text-amber-400 fill-amber-400 mx-auto mb-1" aria-hidden="true" />
            <div data-testid="dashboard-stars" className="text-2xl font-extrabold text-white font-mono-math">
              {totalStars}
            </div>
            <div className="text-[11px] text-slate-400">of {maxStars} Assessed Stars</div>
          </div>
          <div className="rounded-2xl bg-slate-950/75 border border-emerald-400/25 p-4 text-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 mx-auto mb-1" aria-hidden="true" />
            <div data-testid="dashboard-mastered" className="text-2xl font-extrabold text-white font-mono-math">
              {masteredCount}
            </div>
            <div className="text-[11px] text-slate-400">of {ALL_CONCEPTS.length} Mastered</div>
          </div>
          <div className="rounded-2xl bg-slate-950/75 border border-sky-400/25 p-4 text-center">
            <Compass className="w-5 h-5 text-sky-400 mx-auto mb-1" aria-hidden="true" />
            <div data-testid="dashboard-attempts" className="text-2xl font-extrabold text-white font-mono-math">
              {totalAttempts}
            </div>
            <div className="text-[11px] text-slate-400">Completed Attempts</div>
          </div>
          <div className="rounded-2xl bg-slate-950/75 border border-violet-400/25 p-4 text-center">
            <Sparkles className="w-5 h-5 text-violet-400 mx-auto mb-1" aria-hidden="true" />
            <div data-testid="dashboard-badges" className="text-2xl font-extrabold text-white font-mono-math">
              {progress.unlockedBadges.length}
            </div>
            <div className="text-[11px] text-slate-400">of {BADGE_CATALOG.length} Badges</div>
          </div>
        </div>
      </div>

      {/* Recommended Next Frontier (Strictly Dependency-Aware via Assessed Mastery!) */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
          <Compass className="w-4 h-4" aria-hidden="true" />
          Dependency-Ready Recommended Next Steps
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {recommended.map((c) => {
            const st = COGNITIVE_STAGES[c.stage];
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  soundEngine.playPortalOpen();
                  onSelectConcept(c);
                }}
                className="glass-card rounded-2xl p-4 text-left hover:border-amber-400/45 transition cursor-pointer flex flex-col justify-between gap-3 focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${st.badgeBg}`}>
                    Grade {c.grade} · {st.name}
                  </span>
                  <h4 className="text-sm font-bold text-white mt-2">{c.title}</h4>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{c.tagline}</p>
                </div>
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1">
                  Begin Exploration <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Cognitive Development Stages + 6 Mathematical Domains Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
            <Layers className="w-4 h-4" aria-hidden="true" />
            Cognitive Development Stages (Grades K–12)
          </div>
          <div className="space-y-3">
            {STAGE_ORDER.map((sId) => {
              const meta = COGNITIVE_STAGES[sId];
              const stageNodes = ALL_CONCEPTS.filter((c) => c.stage === sId);
              const earned = stageNodes.reduce(
                (a, c) => a + getConceptAssessedStars(progress, c.id),
                0
              );
              const total = stageNodes.length * 3;
              const pct = Math.round((earned / total) * 100);
              return (
                <div key={sId} className="rounded-2xl bg-slate-950/65 border border-white/8 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <StageCompanion stage={sId} size="sm" />
                      <div>
                        <div className="text-sm font-bold text-white">
                          {meta.name} <span className="text-xs font-normal text-slate-400">({meta.grades})</span>
                        </div>
                        <div className="text-[11px] text-slate-400">{meta.piagetStage}</div>
                      </div>
                    </div>
                    <div className="text-xs font-mono-math font-bold text-amber-300">
                      {earned}/{total} ★
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: meta.accentHex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-sky-300">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            Domain Mastery Across K–12 Strands
          </div>
          <div className="space-y-3">
            {DOMAIN_ORDER.map((dId) => {
              const meta = MATH_DOMAINS[dId];
              const domNodes = ALL_CONCEPTS.filter((c) => c.domain === dId);
              const earned = domNodes.reduce(
                (a, c) => a + getConceptAssessedStars(progress, c.id),
                0
              );
              const total = domNodes.length * 3;
              const pct = Math.round((earned / total) * 100);
              return (
                <div key={dId} className="rounded-2xl bg-slate-950/65 border border-white/8 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-white">{meta.name}</span>
                      <span className="text-slate-400 ml-2">({domNodes.length} concepts)</span>
                    </div>
                    <span className="font-mono-math font-bold" style={{ color: meta.colorHex }}>
                      {pct}% ({earned}/{total} ★)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: meta.colorHex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Assessment Evidence Log (Persists Pre-Submission Hints, Builder Corrections, Legacy Provenance & Independent Mastery) */}
      {(() => {
        const evidenceEntries = Object.entries(progress.concepts)
          .filter(([id, c]) => {
            if (!CONCEPT_BY_ID[id]) return false;
            const pHist = summarizeVariantItemHistory(progress, id, 'primary');
            const fHist = summarizeVariantItemHistory(progress, id, 'fresh');
            return (
              Boolean(c.lastEvidence) ||
              Boolean(c.legacyPracticeOnly) ||
              Boolean(getProvenanceLabel(c.provenance)) ||
              pHist.hasAnyAssistance ||
              fHist.hasAnyAssistance
            );
          })
          .sort(([, a], [, b]) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0));

        if (evidenceEntries.length === 0) return null;

        return (
          <div data-testid="dashboard-recent-evidence" className="glass-panel rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-sky-300">
                ✦ Recorded Assessment &amp; Practice Evidence
              </div>
              <span className="text-[11px] text-slate-400">
                Campaign gates require ≥ 1★ Assessed Mastery; 3★ Seal requires Independent Full Mastery
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {evidenceEntries.map(([conceptId, entry]) => {
                const node = CONCEPT_BY_ID[conceptId];
                if (!node) return null;
                const ev = entry.lastEvidence;
                const pHist = summarizeVariantItemHistory(progress, conceptId, 'primary');
                const fHist = summarizeVariantItemHistory(progress, conceptId, 'fresh');
                const preTags = [
                  ...getVariantHistoryTags(pHist, node.challenge.builderTask.mode),
                  ...(fHist.hasAnyAssistance
                    ? getVariantHistoryTags(fHist, node.challenge.builderTask.mode).map(
                        (t) => `Fresh: ${t}`
                      )
                    : []),
                ];
                const tags = ev
                  ? getAssistanceTags(ev, node.challenge.builderTask.mode)
                  : preTags;
                const provenanceLabel = getProvenanceLabel(entry.provenance);
                const hasPreAssistance = pHist.hasAnyAssistance || fHist.hasAnyAssistance;

                return (
                  <button
                    key={conceptId}
                    type="button"
                    data-evidence-concept={conceptId}
                    onClick={() => {
                      soundEngine.playPortalOpen();
                      onSelectConcept(node);
                    }}
                    className="rounded-2xl bg-slate-950/75 hover:bg-slate-900 border border-white/10 hover:border-sky-400/40 p-4 text-left space-y-2 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">
                        G{node.grade}: {node.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                          entry.hasIndependentFullMastery
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                            : ev?.wasAssisted || hasPreAssistance
                              ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                              : entry.assessedStars >= 1
                                ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                                : 'bg-slate-800 border-slate-600 text-slate-300'
                        }`}
                      >
                        {ev
                          ? getOutcomeLabel(ev.outcome, ev.assessedStars)
                          : entry.legacyPracticeOnly
                            ? 'Prior Legacy Practice (0/3★)'
                            : entry.assessedStars >= 1
                              ? `${entry.assessedStars}/3★ Assessed`
                              : 'In-Progress Item Evidence (Not Yet Submitted)'}
                      </span>
                    </div>

                    {provenanceLabel && (
                      <div
                        data-testid="evidence-provenance-label"
                        className="inline-block px-2 py-0.5 rounded-md bg-slate-800/90 border border-slate-600/60 text-[10px] font-semibold text-slate-300"
                      >
                        {provenanceLabel}
                      </div>
                    )}

                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-md bg-white/6 border border-white/10 text-[11px] text-amber-200 font-semibold"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {ev && (
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {ev.explanationSummary}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1 border-t border-white/8">
                      <span>
                        Best: {entry.assessedStars}/3★ · Score {entry.bestScore} ({entry.attempts}{' '}
                        attempt{entry.attempts === 1 ? '' : 's'})
                      </span>
                      <span className="text-amber-300 font-semibold">
                        {entry.hasIndependentFullMastery
                          ? 'Independent 3★ Verified ✓'
                          : 'Open Studio / Fresh Item →'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Achievement Constellations */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="text-sm font-bold text-amber-300">✦ Lumina Achievement Seals</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {BADGE_CATALOG.map((b) => {
            const unlocked = progress.unlockedBadges.includes(b.id);
            return (
              <div
                key={b.id}
                data-badge-id={b.id}
                data-badge-unlocked={String(unlocked)}
                className={`rounded-2xl p-4 border transition ${
                  unlocked
                    ? 'bg-amber-400/12 border-amber-400/40'
                    : 'bg-slate-950/60 border-white/8 opacity-50'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm text-white">
                  <Award className={`w-4 h-4 ${unlocked ? 'text-amber-300' : 'text-slate-600'}`} aria-hidden="true" />
                  {b.title}
                </div>
                <p className="text-xs text-slate-300 mt-1">{b.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
