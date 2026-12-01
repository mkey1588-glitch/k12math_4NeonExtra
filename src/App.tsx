import React, { useState } from 'react';
import { Filter, Sparkles } from 'lucide-react';
import type { ConceptNode } from './types/curriculum';
import { COGNITIVE_STAGES, DOMAIN_ORDER, MATH_DOMAINS, STAGE_ORDER } from './data/stagesAndDomains';
import { useGameProgress } from './store/useGameProgress';
import { TopHUD, type MainViewMode } from './components/TopHUD';
import { GalaxyMap3D } from './components/GalaxyMap3D';
import { DependencyAtlas2D } from './components/DependencyAtlas2D';
import { CurriculumBrowser } from './components/CurriculumBrowser';
import { MasteryDashboard } from './components/MasteryDashboard';
import { ConceptStudio } from './components/ConceptStudio';

export function App() {
  const {
    progress,
    totalStars,
    masteredCount,
    totalAttempts,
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
  } = useGameProgress();

  const [viewMode, setViewMode] = useState<MainViewMode>('galaxy');
  const [activeConcept, setActiveConcept] = useState<ConceptNode | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const handleOpenConcept = (concept: ConceptNode) => {
    setActiveConcept(concept);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeView = (mode: MainViewMode) => {
    setActiveConcept(null);
    setViewMode(mode);
  };

  const showFilterRibbon = !activeConcept && viewMode !== 'dashboard';

  return (
    <div className="min-h-screen cosmic-bg text-slate-100 flex flex-col">
      <TopHUD
        viewMode={viewMode}
        inStudio={Boolean(activeConcept)}
        progress={progress}
        totalStars={totalStars}
        searchQuery={searchQuery}
        onChangeView={handleChangeView}
        onSearchChange={setSearchQuery}
        onToggleExplorerMode={toggleExplorerMode}
        onSwitchProfileMode={switchProfileMode}
        onToggleMute={toggleMuted}
      />

      <main className="flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-4 pt-2 pb-6 space-y-3">
        {/* Global Cognitive Stage & Domain Filter Ribbon */}
        {showFilterRibbon && (
          <div className="glass-card rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" /> Stage:
              </span>
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                  progress.selectedStageFilter === 'all'
                    ? 'bg-white text-slate-950 font-bold'
                    : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                }`}
              >
                All K–12
              </button>
              {STAGE_ORDER.map((sId) => {
                const st = COGNITIVE_STAGES[sId];
                const active = progress.selectedStageFilter === sId;
                return (
                  <button
                    key={sId}
                    type="button"
                    onClick={() => setStageFilter(sId)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition border focus-visible:outline-2 focus-visible:outline-amber-300 ${
                      active
                        ? `${st.badgeBg} font-bold`
                        : 'bg-slate-900/60 border-white/8 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {st.grades}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" /> Domain:
              </span>
              <button
                type="button"
                onClick={() => setDomainFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                  progress.selectedDomainFilter === 'all'
                    ? 'bg-white text-slate-950 font-bold'
                    : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                }`}
              >
                All Strands
              </button>
              {DOMAIN_ORDER.map((dId) => {
                const dm = MATH_DOMAINS[dId];
                const active = progress.selectedDomainFilter === dId;
                return (
                  <button
                    key={dId}
                    type="button"
                    onClick={() => setDomainFilter(dId)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition border focus-visible:outline-2 focus-visible:outline-amber-300 ${
                      active
                        ? 'text-white font-bold'
                        : 'bg-slate-900/60 border-white/8 text-slate-300 hover:bg-slate-800'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: `${dm.colorHex}2e`,
                            borderColor: dm.colorHex,
                            color: dm.colorHex,
                          }
                        : undefined
                    }
                  >
                    {dm.shortName}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active View Area */}
        {activeConcept ? (
          <ConceptStudio
            concept={activeConcept}
            progress={progress}
            onBack={() => setActiveConcept(null)}
            onJumpConcept={handleOpenConcept}
            onMarkLens={markLensExplored}
            onMarkLab={markLabExplored}
            onRecordBuilderHint={recordBuilderHint}
            onRecordBuilderCheck={recordBuilderCheck}
            onRecordMissionHint={recordMissionHint}
            onRecordMissionSubmission={recordMissionSubmission}
            onSubmitChallengeEvidence={recordChallengeEvidence}
          />
        ) : viewMode === 'galaxy' ? (
          <GalaxyMap3D
            progress={progress}
            stageFilter={progress.selectedStageFilter}
            domainFilter={progress.selectedDomainFilter}
            searchQuery={searchQuery}
            onSelectConcept={handleOpenConcept}
          />
        ) : viewMode === 'atlas' ? (
          <DependencyAtlas2D
            progress={progress}
            stageFilter={progress.selectedStageFilter}
            domainFilter={progress.selectedDomainFilter}
            searchQuery={searchQuery}
            onSelectConcept={handleOpenConcept}
          />
        ) : viewMode === 'browser' ? (
          <CurriculumBrowser
            progress={progress}
            stageFilter={progress.selectedStageFilter}
            domainFilter={progress.selectedDomainFilter}
            searchQuery={searchQuery}
            onSelectConcept={handleOpenConcept}
          />
        ) : (
          <MasteryDashboard
            progress={progress}
            totalStars={totalStars}
            masteredCount={masteredCount}
            totalAttempts={totalAttempts}
            onSelectConcept={handleOpenConcept}
            onSwitchProfileMode={switchProfileMode}
            onResetDemoProfile={resetDemoProfile}
          />
        )}
      </main>
    </div>
  );
}

export default App;
