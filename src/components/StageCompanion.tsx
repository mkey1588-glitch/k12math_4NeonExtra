import React from 'react';
import type { CognitiveStageId } from '../types/curriculum';
import { COGNITIVE_STAGES } from '../data/stagesAndDomains';

interface StageCompanionProps {
  stage: CognitiveStageId;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Custom illustrated companion emblems calibrated to each cognitive stage:
 * - sprout (K-2): Pip the Lantern Firefly
 * - harbor (3-5): Captain Gear (Nautical Brass Compass Owl)
 * - spire (6-8): Ada the Cartographer (Astrolabe Fox)
 * - observatory (9-12): Professor Nova (Celestial Armillary Spirit)
 */
export const StageCompanion: React.FC<StageCompanionProps> = ({
  stage,
  size = 'md',
  className = '',
}) => {
  const dim = size === 'sm' ? 40 : size === 'lg' ? 76 : 56;
  const meta = COGNITIVE_STAGES[stage];

  return (
    <div
      className={`relative shrink-0 rounded-2xl flex items-center justify-center border border-white/15 bg-slate-900/80 shadow-lg ${className}`}
      style={{
        width: dim,
        height: dim,
        boxShadow: `0 0 24px -4px ${meta.accentHex}55`,
      }}
      title={`${meta.mentorName} — ${meta.mentorTitle}`}
    >
      {stage === 'sprout' && (
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5 animate-float-slow">
          <defs>
            <radialGradient id="pipGlow" cx="50%" cy="60%" r="50%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="65%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="36" r="22" fill="url(#pipGlow)" opacity="0.55" />
          {/* Wings */}
          <ellipse cx="19" cy="27" rx="10" ry="6" transform="rotate(-22 19 27)" fill="#a7f3d0" opacity="0.75" />
          <ellipse cx="45" cy="27" rx="10" ry="6" transform="rotate(22 45 27)" fill="#a7f3d0" opacity="0.75" />
          {/* Body */}
          <ellipse cx="32" cy="38" rx="11" ry="13" fill="#fde047" />
          <ellipse cx="32" cy="33" rx="11" ry="9" fill="#10b981" />
          {/* Cute eyes */}
          <circle cx="28" cy="31" r="2.3" fill="#06281e" />
          <circle cx="36" cy="31" r="2.3" fill="#06281e" />
          <circle cx="28.8" cy="30.2" r="0.8" fill="#ffffff" />
          <circle cx="36.8" cy="30.2" r="0.8" fill="#ffffff" />
          {/* Smile */}
          <path d="M29 35 Q32 38 35 35" stroke="#06281e" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          {/* Antennae */}
          <path d="M27 24 Q24 16 20 15" stroke="#6ee7b7" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M37 24 Q40 16 44 15" stroke="#6ee7b7" strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="20" cy="15" r="2.4" fill="#fde047" />
          <circle cx="44" cy="15" r="2.4" fill="#fde047" />
        </svg>
      )}

      {stage === 'harbor' && (
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          {/* Brass gear halo */}
          <circle cx="32" cy="32" r="22" fill="none" stroke="#fb923c" strokeWidth="3" strokeDasharray="6 4" />
          <circle cx="32" cy="32" r="17" fill="#0f2942" stroke="#38bdf8" strokeWidth="2" />
          {/* Compass star */}
          <polygon points="32,12 36,28 52,32 36,36 32,52 28,36 12,32 28,28" fill="#38bdf8" opacity="0.28" />
          {/* Owl / Captain goggles */}
          <circle cx="25" cy="30" r="6" fill="#0c1b2e" stroke="#fbbf24" strokeWidth="2.4" />
          <circle cx="39" cy="30" r="6" fill="#0c1b2e" stroke="#fbbf24" strokeWidth="2.4" />
          <line x1="31" y1="30" x2="33" y2="30" stroke="#fbbf24" strokeWidth="2.4" />
          <circle cx="25" cy="30" r="2.2" fill="#7dd3fc" />
          <circle cx="39" cy="30" r="2.2" fill="#7dd3fc" />
          <polygon points="32,34 29,39 35,39" fill="#fb923c" />
        </svg>
      )}

      {stage === 'spire' && (
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          {/* Astrolabe rings */}
          <ellipse cx="32" cy="32" rx="23" ry="11" transform="rotate(-28 32 32)" fill="none" stroke="#2dd4bf" strokeWidth="1.8" opacity="0.8" />
          <ellipse cx="32" cy="32" rx="23" ry="11" transform="rotate(28 32 32)" fill="none" stroke="#a78bfa" strokeWidth="1.8" opacity="0.8" />
          {/* Geometric fox / diamond emblem */}
          <polygon points="32,13 46,30 32,51 18,30" fill="#1e1b4b" stroke="#c4b5fd" strokeWidth="2" />
          <polygon points="21,25 25,15 30,22" fill="#a78bfa" />
          <polygon points="43,25 39,15 34,22" fill="#a78bfa" />
          <circle cx="27" cy="31" r="2.2" fill="#5eead4" />
          <circle cx="37" cy="31" r="2.2" fill="#5eead4" />
          <path d="M29 38 L32 41 L35 38" stroke="#e9d5ff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
      )}

      {stage === 'observatory' && (
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          {/* Armillary sphere */}
          <circle cx="32" cy="32" r="22" fill="none" stroke="#fbbf24" strokeWidth="1.8" opacity="0.85" />
          <ellipse cx="32" cy="32" rx="22" ry="9" fill="none" stroke="#f472b6" strokeWidth="1.6" />
          <ellipse cx="32" cy="32" rx="9" ry="22" fill="none" stroke="#38bdf8" strokeWidth="1.6" />
          {/* Star core */}
          <polygon
            points="32,18 35.5,28.5 46,32 35.5,35.5 32,46 28.5,35.5 18,32 28.5,28.5"
            fill="#fef08a"
          />
          <circle cx="32" cy="32" r="4" fill="#ffffff" />
          <circle cx="51" cy="21" r="2.5" fill="#fbbf24" />
          <circle cx="14" cy="44" r="2" fill="#f472b6" />
        </svg>
      )}
    </div>
  );
};
