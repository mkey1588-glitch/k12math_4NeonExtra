import React from 'react';
import {
  Sparkles,
  Globe2,
  GitBranch,
  LayoutGrid,
  Award,
  Volume2,
  VolumeX,
  Star,
  Unlock,
  Lock,
  Search,
  FlaskConical,
  UserCheck,
} from 'lucide-react';
import type { GameProgressState, ProfileMode } from '../types/curriculum';
import { getRankForXp } from '../data/stagesAndDomains';
import { ALL_CONCEPTS } from '../data/curriculumIndex';
import { soundEngine } from '../audio/soundEngine';

export type MainViewMode = 'galaxy' | 'atlas' | 'browser' | 'dashboard';

interface TopHUDProps {
  viewMode: MainViewMode;
  inStudio: boolean;
  progress: GameProgressState;
  totalStars: number;
  searchQuery: string;
  onChangeView: (mode: MainViewMode) => void;
  onSearchChange: (q: string) => void;
  onToggleExplorerMode: () => void;
  onSwitchProfileMode: (mode: ProfileMode) => void;
  onToggleMute: () => void;
}

export const TopHUD: React.FC<TopHUDProps> = ({
  viewMode,
  inStudio,
  progress,
  totalStars,
  searchQuery,
  onChangeView,
  onSearchChange,
  onToggleExplorerMode,
  onSwitchProfileMode,
  onToggleMute,
}) => {
  const { current: rank } = getRankForXp(progress.xp);
  const maxStars = ALL_CONCEPTS.length * 3;
  const isDemo = progress.profileMode === 'demo';

  return (
    <header className="sticky top-0 z-30 px-3 sm:px-4 pt-2.5 pb-2">
      <div className="max-w-[1600px] mx-auto space-y-1.5">
        {isDemo && (
          <div
            role="status"
            data-testid="demo-profile-banner"
            className="rounded-xl bg-violet-500/20 border border-violet-400/45 px-3.5 py-1.5 text-xs text-violet-100 flex flex-wrap items-center justify-between gap-2 backdrop-blur-md"
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <FlaskConical className="w-3.5 h-3.5 text-violet-300 shrink-0" aria-hidden="true" />
              Sample Demo Profile active — tutorial achievements stay isolated from your Learner Profile.
            </span>
            <button
              type="button"
              onClick={() => onSwitchProfileMode('learner')}
              className="px-2.5 py-1 rounded-lg bg-violet-400 text-slate-950 font-bold text-[11px] hover:brightness-110 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              Return to Learner Profile
            </button>
          </div>
        )}

        <div className="glass-panel rounded-2xl px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand Emblem */}
          <button
            type="button"
            aria-label="LUMINA Home"
            onClick={() => {
              soundEngine.playTick();
              onChangeView('galaxy');
            }}
            className="flex items-center gap-2.5 cursor-pointer group text-left focus-visible:outline-2 focus-visible:outline-amber-300 rounded-xl"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 flex items-center justify-center shadow-lg shadow-amber-500/25 group-hover:scale-105 transition">
              <Sparkles className="w-5 h-5 text-slate-950" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display font-bold text-base sm:text-lg tracking-tight text-white leading-none flex items-center gap-1.5">
                LUMINA
                <span className="text-[10px] font-sans font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  K–12
                </span>
              </div>
              <div className="text-[10px] sm:text-[11px] text-slate-400 leading-tight mt-0.5">
                Living Mathematics Universe
              </div>
            </div>
          </button>

          {/* Primary Navigation Tabs — stable accessible labels at both mobile (390×844) and desktop */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-white/8"
          >
            {[
              { id: 'galaxy' as const, label: '3D Galaxy', icon: <Globe2 className="w-4 h-4" aria-hidden="true" /> },
              { id: 'atlas' as const, label: 'Dependency Atlas', icon: <GitBranch className="w-4 h-4" aria-hidden="true" /> },
              { id: 'browser' as const, label: 'K–12 Curriculum', icon: <LayoutGrid className="w-4 h-4" aria-hidden="true" /> },
              { id: 'dashboard' as const, label: 'Mastery & Insights', icon: <Award className="w-4 h-4" aria-hidden="true" /> },
            ].map((item) => {
              const active = !inStudio && viewMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    soundEngine.playTick();
                    onChangeView(item.id);
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    active
                      ? 'bg-gradient-to-r from-sky-500/25 to-indigo-500/25 text-white border border-sky-400/40 shadow'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.icon}
                  <span className="sr-only sm:not-sr-only">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {!inStudio && viewMode !== 'dashboard' && (
              <div className="relative hidden md:block">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Search K–12 topics"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search K–12 topic..."
                  className="w-40 lg:w-48 pl-8 pr-3 py-1.5 rounded-xl bg-slate-950/75 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/50"
                />
              </div>
            )}

            {/* Profile Switcher: Learner Profile vs Isolated Demo Showcase */}
            <button
              type="button"
              aria-label={isDemo ? 'Switch to Learner Profile' : 'Open Sample Demo Profile'}
              onClick={() => onSwitchProfileMode(isDemo ? 'learner' : 'demo')}
              title={
                isDemo
                  ? 'Currently in Sample Demo Profile. Click to return to your Learner Profile.'
                  : 'Try Sample Demo Profile (isolated from your real learner record).'
              }
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                isDemo
                  ? 'bg-violet-500/25 border-violet-400/50 text-violet-100'
                  : 'bg-slate-900/80 hover:bg-slate-800 border-white/12 text-slate-300'
              }`}
            >
              {isDemo ? (
                <FlaskConical className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
              ) : (
                <UserCheck className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
              )}
              <span className="sr-only xl:not-sr-only">
                {isDemo ? 'Demo Profile' : 'Learner'}
              </span>
            </button>

            {/* Explorer vs Campaign Mode Toggle */}
            <button
              type="button"
              aria-label={progress.explorerMode ? 'Open Explorer Mode (click for Campaign Path)' : 'Campaign Path Mode (click for Open Explorer)'}
              onClick={onToggleExplorerMode}
              title={
                progress.explorerMode
                  ? 'Explorer Mode ON: Browse any K–12 topic freely. Click for Campaign Path prerequisite gates.'
                  : 'Campaign Path ON: Prerequisite mastery gates active. Click for Open Explorer.'
              }
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                progress.explorerMode
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                  : 'bg-violet-500/15 border-violet-400/35 text-violet-200'
              }`}
            >
              {progress.explorerMode ? (
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="sr-only xl:not-sr-only">
                {progress.explorerMode ? 'Open Explorer' : 'Campaign Path'}
              </span>
            </button>

            {/* Stars & XP Pill — visible at mobile AND desktop */}
            <div
              data-testid="hud-progress-pill"
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-950/75 border border-white/10 text-xs"
            >
              <span data-testid="hud-stars" className="flex items-center gap-1 font-bold text-amber-300">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                {totalStars}/{maxStars}
              </span>
              <span className="text-slate-600">|</span>
              <span data-testid="hud-xp" className="font-mono-math font-bold text-sky-300">
                {progress.xp} XP
              </span>
              <span className="hidden lg:inline text-slate-400 text-[11px]">
                {rank.icon} {rank.title}
              </span>
            </div>

            {/* Mute Toggle */}
            <button
              type="button"
              aria-label={progress.muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
              onClick={onToggleMute}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              {progress.muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
