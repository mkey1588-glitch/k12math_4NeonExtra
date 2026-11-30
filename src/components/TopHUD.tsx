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
} from 'lucide-react';
import type { GameProgressState } from '../types/curriculum';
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
  onToggleMute,
}) => {
  const { current: rank } = getRankForXp(progress.xp);
  const maxStars = ALL_CONCEPTS.length * 3;

  return (
    <header className="sticky top-0 z-30 px-4 pt-3 pb-2">
      <div className="max-w-[1600px] mx-auto glass-panel rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand Emblem */}
        <button
          onClick={() => {
            soundEngine.playTick();
            onChangeView('galaxy');
          }}
          className="flex items-center gap-2.5 cursor-pointer group text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 flex items-center justify-center shadow-lg shadow-amber-500/25 group-hover:scale-105 transition">
            <Sparkles className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <div className="font-display font-bold text-lg tracking-tight text-white leading-none flex items-center gap-1.5">
              LUMINA
              <span className="text-[10px] font-sans font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                K–12
              </span>
            </div>
            <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
              Living Mathematics Universe
            </div>
          </div>
        </button>

        {/* Primary Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-white/8">
          {[
            { id: 'galaxy' as const, label: '3D Galaxy', icon: <Globe2 className="w-4 h-4" /> },
            { id: 'atlas' as const, label: 'Dependency Atlas', icon: <GitBranch className="w-4 h-4" /> },
            { id: 'browser' as const, label: 'K–12 Curriculum', icon: <LayoutGrid className="w-4 h-4" /> },
            { id: 'dashboard' as const, label: 'Mastery & Insights', icon: <Award className="w-4 h-4" /> },
          ].map((item) => {
            const active = !inStudio && viewMode === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  soundEngine.playTick();
                  onChangeView(item.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-sky-500/25 to-indigo-500/25 text-white border border-sky-400/40 shadow'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.icon}
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Utility Controls: Search + Explorer Mode + Stars/XP + Sound */}
        <div className="flex items-center gap-2">
          {!inStudio && viewMode !== 'dashboard' && (
            <div className="relative hidden md:block">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search K–12 topic..."
                className="w-44 lg:w-52 pl-8 pr-3 py-1.5 rounded-xl bg-slate-950/75 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/50"
              />
            </div>
          )}

          {/* Explorer vs Campaign Mode Toggle */}
          <button
            onClick={onToggleExplorerMode}
            title={
              progress.explorerMode
                ? 'Explorer Mode ON: Every K-12 topic unlocked for open discovery. Click to switch to Prerequisite Campaign Mode.'
                : 'Campaign Mode ON: Earn stars in prerequisites to unlock advanced grades. Click to unlock all.'
            }
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
              progress.explorerMode
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-violet-500/15 border-violet-400/35 text-violet-200'
            }`}
          >
            {progress.explorerMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span className="hidden xl:inline">
              {progress.explorerMode ? 'Open Explorer' : 'Campaign Path'}
            </span>
          </button>

          {/* Stars & XP Pill */}
          <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-950/75 border border-white/10 text-xs">
            <span className="flex items-center gap-1 font-bold text-amber-300">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {totalStars}/{maxStars}
            </span>
            <span className="text-slate-600">|</span>
            <span className="font-mono-math font-bold text-sky-300">{progress.xp} XP</span>
            <span className="hidden lg:inline text-slate-400 text-[11px]">
              {rank.icon} {rank.title}
            </span>
          </div>

          {/* Mute Toggle */}
          <button
            onClick={onToggleMute}
            className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer transition"
            title={progress.muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
          >
            {progress.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
          </button>
        </div>
      </div>
    </header>
  );
};
