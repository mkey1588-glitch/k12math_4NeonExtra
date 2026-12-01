import React from 'react';
import { Star, Lock, Box, BookOpen, PlayCircle, ArrowRight } from 'lucide-react';
import type { CognitiveStageId, ConceptNode, GameProgressState, MathDomainId } from '../types/curriculum';
import { ALL_CONCEPTS, arePrerequisitesMet, isConceptUnlocked } from '../data/curriculumIndex';
import { COGNITIVE_STAGES, MATH_DOMAINS, STAGE_ORDER } from '../data/stagesAndDomains';
import { getConceptAssessedStars } from '../domain/progressEngine';
import { soundEngine } from '../audio/soundEngine';
import { MathFormula } from './MathFormula';
import { StageCompanion } from './StageCompanion';

interface CurriculumBrowserProps {
  progress: GameProgressState;
  stageFilter: CognitiveStageId | 'all';
  domainFilter: MathDomainId | 'all';
  searchQuery: string;
  onSelectConcept: (c: ConceptNode) => void;
}

export const CurriculumBrowser: React.FC<CurriculumBrowserProps> = ({
  progress,
  stageFilter,
  domainFilter,
  searchQuery,
  onSelectConcept,
}) => {
  const filtered = ALL_CONCEPTS.filter((c) => {
    if (stageFilter !== 'all' && c.stage !== stageFilter) return false;
    if (domainFilter !== 'all' && c.domain !== domainFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        c.title.toLowerCase().includes(q) ||
        c.shortTitle.toLowerCase().includes(q) ||
        c.tagline.toLowerCase().includes(q) ||
        `grade ${c.grade.toLowerCase()}`.includes(q)
      );
    }
    return true;
  });

  const stagesToShow = stageFilter === 'all' ? STAGE_ORDER : [stageFilter];

  return (
    <div className="space-y-8 pb-8">
      {stagesToShow.map((sId) => {
        const meta = COGNITIVE_STAGES[sId];
        const items = filtered.filter((c) => c.stage === sId);
        if (items.length === 0) return null;

        return (
          <section key={sId} className="space-y-4">
            <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 border border-white/12">
              <div className="flex items-center gap-4">
                <StageCompanion stage={sId} size="md" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border ${meta.badgeBg}`}>
                      {meta.grades} · {meta.ageRange}
                    </span>
                    <span className="text-xs text-slate-400">{meta.piagetStage}</span>
                  </div>
                  <h2 className="text-2xl font-bold text-white mt-1">
                    {meta.name} <span className="text-slate-400 font-normal text-base">— {meta.subtitle}</span>
                  </h2>
                  <p className="text-xs text-slate-300 mt-1 max-w-3xl">{meta.pedagogyFocus}</p>
                </div>
              </div>
              <div className="text-right text-xs text-slate-400">
                <div className="text-white font-bold text-base">{items.length} Mastery Concepts</div>
                <div>Guided by {meta.mentorName}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {items.map((concept) => {
                const domain = MATH_DOMAINS[concept.domain];
                const conceptProg = progress.concepts[concept.id];
                const stars = getConceptAssessedStars(progress, concept.id);
                const unlocked = isConceptUnlocked(concept.id, progress);
                const prereqsMet = arePrerequisitesMet(concept.id, progress);

                return (
                  <button
                    key={concept.id}
                    type="button"
                    data-concept-id={concept.id}
                    data-prereqs-met={String(prereqsMet)}
                    data-unlocked={String(unlocked)}
                    aria-disabled={!unlocked}
                    onClick={() => {
                      if (unlocked) {
                        soundEngine.playPortalOpen();
                        onSelectConcept(concept);
                      } else {
                        soundEngine.playGentleNudge();
                      }
                    }}
                    className={`glass-card rounded-2xl p-5 flex flex-col justify-between gap-3.5 text-left transition group focus-visible:outline-2 focus-visible:outline-amber-300 ${
                      unlocked
                        ? 'hover:border-amber-400/45 hover:-translate-y-0.5 cursor-pointer'
                        : 'opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <div className="space-y-2.5 w-full">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-white/8 text-xs font-bold text-white">
                          {concept.grade === 'K' ? 'Kindergarten' : `Grade ${concept.grade}`}
                        </span>
                        <span
                          className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold"
                          style={{ color: domain.colorHex, backgroundColor: `${domain.colorHex}1c` }}
                        >
                          {domain.shortName}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-white group-hover:text-amber-200 transition leading-snug">
                          {concept.title}
                        </h3>
                        <p className="text-xs text-slate-300 mt-1 leading-relaxed line-clamp-2">
                          {concept.tagline}
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-950/75 border border-white/8 px-3 py-2 text-center text-xs text-amber-200 overflow-x-auto">
                        <MathFormula math={concept.formulaSpotlight} />
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-white/8 w-full">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <div className="flex items-center gap-2.5">
                          <span className="flex items-center gap-1 text-emerald-300/90">
                            <BookOpen className="w-3 h-3" aria-hidden="true" /> 3 Lenses
                          </span>
                          <span className="flex items-center gap-1 text-sky-300/90">
                            <PlayCircle className="w-3 h-3" aria-hidden="true" /> 2D Sim
                          </span>
                          <span className="flex items-center gap-1 text-amber-300/90">
                            <Box className="w-3 h-3" aria-hidden="true" /> 3D Lab
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {conceptProg?.lastEvidence?.wasAssisted && !conceptProg?.hasIndependentFullMastery && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-[10px] font-bold text-amber-200">
                              Assisted
                            </span>
                          )}
                          <div className="flex items-center gap-0.5" aria-label={`${stars} of 3 assessed stars`}>
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                aria-hidden="true"
                                className={`w-3.5 h-3.5 ${
                                  s <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">
                          {concept.prerequisites.length === 0
                            ? 'Entry Foundation'
                            : prereqsMet
                              ? `Assessed prerequisites met (${concept.prerequisites.length})`
                              : `${concept.prerequisites.length} assessed prerequisite${concept.prerequisites.length > 1 ? 's' : ''} closed`}
                        </span>
                        <span className="font-bold text-amber-300 flex items-center gap-1 group-hover:translate-x-0.5 transition">
                          {unlocked ? (
                            <>
                              Launch <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" /> Locked
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};
