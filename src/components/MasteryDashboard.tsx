import React from 'react';
import { Award, Star, Sparkles, Compass, ArrowRight, Layers, CheckCircle2 } from 'lucide-react';
import type { ConceptNode, GameProgressState } from '../types/curriculum';
import { ALL_CONCEPTS, getRecommendedNextConcepts } from '../data/curriculumIndex';
import {
  COGNITIVE_STAGES,
  DOMAIN_ORDER,
  MATH_DOMAINS,
  STAGE_ORDER,
  getRankForXp,
} from '../data/stagesAndDomains';
import { StageCompanion } from './StageCompanion';
import { soundEngine } from '../audio/soundEngine';

interface MasteryDashboardProps {
  progress: GameProgressState;
  totalStars: number;
  masteredCount: number;
  onSelectConcept: (c: ConceptNode) => void;
}

const BADGE_CATALOG = [
  { id: 'first-spark', title: 'First Starlight', desc: 'Began the K–12 Mathematics Odyssey' },
  { id: 'multi-lens-thinker', title: 'Multi-Lens Thinker', desc: 'Explored Concrete, Visual & Formal lenses on a topic' },
  { id: 'spatial-sculptor', title: '3D Spatial Sculptor', desc: 'Manipulated an interactive Three.js 3D Math Lab' },
  { id: 'motion-watcher', title: 'Motion Visualist', desc: 'Explored a 2D Motion Studio proof animation' },
  { id: 'perfect-constellation', title: '3-Star Mastery', desc: 'Aced a Concept Arena with 3/3 Stars' },
  { id: 'k12-voyager', title: 'K–12 Voyager', desc: 'Mastered 5 or more concepts across the galaxy' },
  { id: 'grand-architect', title: 'Grand Lumina Architect', desc: 'Mastered 12+ concepts across domains' },
];

export const MasteryDashboard: React.FC<MasteryDashboardProps> = ({
  progress,
  totalStars,
  masteredCount,
  onSelectConcept,
}) => {
  const { current: rank, next: nextRank } = getRankForXp(progress.xp);
  const recommended = getRecommendedNextConcepts(progress);
  const maxStars = ALL_CONCEPTS.length * 3;
  const xpPct = nextRank
    ? Math.min(100, Math.round(((progress.xp - rank.minXp) / (nextRank.minXp - rank.minXp)) * 100))
    : 100;

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Scholar Banner */}
      <div className="glass-panel rounded-3xl p-6 grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 items-center border border-white/12">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-xs font-bold text-amber-300">
            <Award className="w-3.5 h-3.5" />
            Cognitive Mastery & Educator Atlas
          </div>
          <h1 className="text-3xl font-bold text-white">
            {rank.icon} {rank.title}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Tracking conceptual depth across all <strong>39 K–12 mathematical topics</strong>, four Piagetian/Bruner cognitive developmental stages, and six interconnected domains.
          </p>

          {/* XP Progress */}
          <div className="space-y-1.5 pt-1 max-w-lg">
            <div className="flex justify-between text-xs">
              <span className="font-mono-math text-sky-300 font-bold">{progress.xp} XP Earned</span>
              <span className="text-slate-400">
                {nextRank ? `${nextRank.minXp - progress.xp} XP to ${nextRank.title}` : 'Maximum Scholar Rank Achieved!'}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-amber-400 to-rose-400 rounded-full transition-all"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-slate-950/75 border border-amber-400/25 p-4 text-center">
            <Star className="w-5 h-5 text-amber-400 fill-amber-400 mx-auto mb-1" />
            <div className="text-2xl font-extrabold text-white font-mono-math">{totalStars}</div>
            <div className="text-[11px] text-slate-400">of {maxStars} Stars</div>
          </div>
          <div className="rounded-2xl bg-slate-950/75 border border-emerald-400/25 p-4 text-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
            <div className="text-2xl font-extrabold text-white font-mono-math">{masteredCount}</div>
            <div className="text-[11px] text-slate-400">of {ALL_CONCEPTS.length} Topics</div>
          </div>
          <div className="rounded-2xl bg-slate-950/75 border border-violet-400/25 p-4 text-center">
            <Sparkles className="w-5 h-5 text-violet-400 mx-auto mb-1" />
            <div className="text-2xl font-extrabold text-white font-mono-math">
              {progress.unlockedBadges.length}
            </div>
            <div className="text-[11px] text-slate-400">of {BADGE_CATALOG.length} Badges</div>
          </div>
        </div>
      </div>

      {/* Recommended Next Frontier (Dependency-Aware!) */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
          <Compass className="w-4 h-4" />
          Dependency-Ready Recommended Next Steps
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {recommended.map((c) => {
            const st = COGNITIVE_STAGES[c.stage];
            return (
              <button
                key={c.id}
                onClick={() => {
                  soundEngine.playPortalOpen();
                  onSelectConcept(c);
                }}
                className="glass-card rounded-2xl p-4 text-left hover:border-amber-400/45 transition cursor-pointer flex flex-col justify-between gap-3"
              >
                <div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${st.badgeBg}`}>
                    Grade {c.grade} · {st.name}
                  </span>
                  <h4 className="text-sm font-bold text-white mt-2">{c.title}</h4>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{c.tagline}</p>
                </div>
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1">
                  Begin Exploration <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Cognitive Development Stages + 6 Mathematical Domains Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Piaget / Bruner Cognitive Stages */}
        <div className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
            <Layers className="w-4 h-4" />
            Cognitive Development Stages (Grades K–12)
          </div>
          <div className="space-y-3">
            {STAGE_ORDER.map((sId) => {
              const meta = COGNITIVE_STAGES[sId];
              const stageNodes = ALL_CONCEPTS.filter((c) => c.stage === sId);
              const earned = stageNodes.reduce((a, c) => a + (progress.concepts[c.id]?.stars ?? 0), 0);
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
                      style={{ width: `${Math.max(4, pct)}%`, backgroundColor: meta.accentHex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 6 Mathematical Strands */}
        <div className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-sky-300">
            <Sparkles className="w-4 h-4" />
            Domain Mastery Across K–12 Strands
          </div>
          <div className="space-y-3">
            {DOMAIN_ORDER.map((dId) => {
              const meta = MATH_DOMAINS[dId];
              const domNodes = ALL_CONCEPTS.filter((c) => c.domain === dId);
              const earned = domNodes.reduce((a, c) => a + (progress.concepts[c.id]?.stars ?? 0), 0);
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
                      style={{ width: `${Math.max(4, pct)}%`, backgroundColor: meta.colorHex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Achievement Constellations */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="text-sm font-bold text-amber-300">✦ Lumina Achievement Seals</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {BADGE_CATALOG.map((b) => {
            const unlocked = progress.unlockedBadges.includes(b.id);
            return (
              <div
                key={b.id}
                className={`rounded-2xl p-4 border transition ${
                  unlocked
                    ? 'bg-amber-400/12 border-amber-400/40'
                    : 'bg-slate-950/60 border-white/8 opacity-50'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm text-white">
                  <Award className={`w-4 h-4 ${unlocked ? 'text-amber-300' : 'text-slate-600'}`} />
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
