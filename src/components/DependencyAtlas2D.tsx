import React, { useMemo, useState } from 'react';
import { GitBranch, Sparkles, Star, Lock, ArrowRight, Link2, Layers } from 'lucide-react';
import type { CognitiveStageId, ConceptNode, GameProgressState, MathDomainId } from '../types/curriculum';
import {
  ALL_CONCEPTS,
  CONCEPT_BY_ID,
  getAllAncestors,
  getAllCrossLinks,
  getAllDescendants,
  getDirectUnlocks,
  isConceptUnlocked,
} from '../data/curriculumIndex';
import { COGNITIVE_STAGES, MATH_DOMAINS, STAGE_ORDER } from '../data/stagesAndDomains';
import { getConceptAssessedStars } from '../domain/progressEngine';
import { soundEngine } from '../audio/soundEngine';
import { MathFormula } from './MathFormula';

interface DependencyAtlas2DProps {
  progress: GameProgressState;
  stageFilter: CognitiveStageId | 'all';
  domainFilter: MathDomainId | 'all';
  searchQuery: string;
  onSelectConcept: (concept: ConceptNode) => void;
}

const GRADES = ['K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] as const;

export const DependencyAtlas2D: React.FC<DependencyAtlas2DProps> = ({
  progress,
  stageFilter,
  domainFilter,
  searchQuery,
  onSelectConcept,
}) => {
  const [selectedId, setSelectedId] = useState<string>('g8-pythagorean-theorem');
  const [showCrossLinks, setShowCrossLinks] = useState(true);

  const selected = CONCEPT_BY_ID[selectedId] ?? ALL_CONCEPTS[0];
  const ancestors = useMemo(() => getAllAncestors(selected.id), [selected.id]);
  const descendants = useMemo(() => getAllDescendants(selected.id), [selected.id]);
  const directUnlocks = useMemo(() => getDirectUnlocks(selected.id), [selected.id]);
  const crossLinks = useMemo(() => getAllCrossLinks(selected.id), [selected.id]);

  // Compute crisp blueprint coordinates across 13 grade columns (K..12) × 3 rows per grade
  const layout = useMemo(() => {
    const colWidth = 178;
    const rowHeight = 162;
    const padLeft = 100;
    const padTop = 92;
    const coords: Record<string, { x: number; y: number }> = {};
    const gradeCounts: Record<string, number> = {};

    ALL_CONCEPTS.forEach((c) => {
      const idx = gradeCounts[c.grade] ?? 0;
      gradeCounts[c.grade] = idx + 1;
      const x = padLeft + c.gradeNumeric * colWidth;
      const y = padTop + idx * rowHeight + (c.gradeNumeric % 2 === 1 ? 24 : 0);
      coords[c.id] = { x, y };
    });

    return {
      coords,
      width: padLeft * 2 + 12 * colWidth + 60,
      height: padTop + 3 * rowHeight + 50,
      colWidth,
      padLeft,
    };
  }, []);

  const matchesFilter = (c: ConceptNode) => {
    if (stageFilter !== 'all' && c.stage !== stageFilter) return false;
    if (domainFilter !== 'all' && c.domain !== domainFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        c.title.toLowerCase().includes(q) ||
        c.shortTitle.toLowerCase().includes(q) ||
        c.tagline.toLowerCase().includes(q)
      );
    }
    return true;
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_370px] gap-4 lg:h-[calc(100vh-176px)] lg:min-h-[560px]">
      {/* Scrollable Interactive Blueprint Graph */}
      <div className="glass-panel rounded-3xl overflow-hidden flex flex-col min-h-[480px]">
        <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <GitBranch className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-base font-bold text-white">K–12 Logical Dependency & Interconnection Blueprint</h2>
              <p className="text-xs text-slate-400">
                Click any node to illuminate its full prerequisite roots (cyan) and downstream unlocks (amber) across K–12
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              soundEngine.playTick();
              setShowCrossLinks((v) => !v);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
              showCrossLinks
                ? 'bg-amber-400/15 border-amber-400/40 text-amber-200'
                : 'bg-slate-800/80 border-white/10 text-slate-400'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            {showCrossLinks ? 'Cross-Domain Bridges: ON' : 'Cross-Domain Bridges: OFF'}
          </button>
        </div>

        {/* Stage Band Legend */}
        <div className="px-5 py-2 bg-slate-950/50 border-b border-white/5 flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
          {STAGE_ORDER.map((s) => (
            <span key={s} className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: COGNITIVE_STAGES[s].accentHex }}
              />
              <strong className="text-white">{COGNITIVE_STAGES[s].grades}</strong>
              <span className="text-slate-400">{COGNITIVE_STAGES[s].name}</span>
            </span>
          ))}
        </div>

        <div className="relative flex-1 overflow-auto bg-[#060a15]">
          <svg
            width={layout.width}
            height={layout.height}
            className="block select-none"
          >
            <defs>
              <marker id="arrowCyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
              </marker>
              <marker id="arrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24" />
              </marker>
              <marker id="arrowMuted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
              </marker>
            </defs>

            {/* Stage Column Shaded Bands */}
            {[
              { start: 0, end: 2, stage: 'sprout' as const },
              { start: 3, end: 5, stage: 'harbor' as const },
              { start: 6, end: 8, stage: 'spire' as const },
              { start: 9, end: 12, stage: 'observatory' as const },
            ].map((band) => {
              const x1 = layout.padLeft + band.start * layout.colWidth - 78;
              const w = (band.end - band.start + 1) * layout.colWidth - 10;
              const meta = COGNITIVE_STAGES[band.stage];
              return (
                <g key={band.stage}>
                  <rect
                    x={x1}
                    y={14}
                    width={w}
                    height={layout.height - 28}
                    rx={18}
                    fill={meta.accentHex}
                    fillOpacity={0.04}
                    stroke={meta.accentHex}
                    strokeOpacity={0.14}
                    strokeDasharray="6 6"
                  />
                  <text
                    x={x1 + 16}
                    y={34}
                    fill={meta.accentHex}
                    fontSize={11}
                    fontWeight={700}
                    letterSpacing="0.06em"
                  >
                    {meta.name.toUpperCase()} ({meta.grades})
                  </text>
                </g>
              );
            })}

            {/* Grade Column Headers */}
            {GRADES.map((g, idx) => (
              <text
                key={g}
                x={layout.padLeft + idx * layout.colWidth}
                y={58}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize={12}
                fontWeight={700}
              >
                {g === 'K' ? 'Kindergarten' : `Grade ${g}`}
              </text>
            ))}

            {/* Prerequisite Directed Edges */}
            {ALL_CONCEPTS.map((c) =>
              c.prerequisites.map((preId) => {
                const p1 = layout.coords[preId];
                const p2 = layout.coords[c.id];
                if (!p1 || !p2) return null;

                const isAncestorEdge =
                  (c.id === selected.id || ancestors.has(c.id)) &&
                  (preId === selected.id || ancestors.has(preId));
                const isDescendantEdge =
                  (preId === selected.id || descendants.has(preId)) &&
                  (c.id === selected.id || descendants.has(c.id));

                const dx = Math.max(40, (p2.x - p1.x) * 0.45);
                const pathD = `M ${p1.x + 64} ${p1.y} C ${p1.x + 64 + dx} ${p1.y}, ${p2.x - 64 - dx} ${p2.y}, ${p2.x - 68} ${p2.y}`;

                const stroke = isAncestorEdge
                  ? '#38bdf8'
                  : isDescendantEdge
                    ? '#fbbf24'
                    : '#334155';
                const opacity = isAncestorEdge || isDescendantEdge ? 0.95 : 0.3;
                const strokeWidth = isAncestorEdge || isDescendantEdge ? 2.6 : 1.2;

                return (
                  <path
                    key={`${preId}->${c.id}`}
                    d={pathD}
                    fill="none"
                    stroke={stroke}
                    strokeOpacity={opacity}
                    strokeWidth={strokeWidth}
                    markerEnd={
                      isAncestorEdge
                        ? 'url(#arrowCyan)'
                        : isDescendantEdge
                          ? 'url(#arrowAmber)'
                          : 'url(#arrowMuted)'
                    }
                  />
                );
              })
            )}

            {/* Cross-Domain Conceptual Bridges (Curved Gold Dashed Arcs) */}
            {showCrossLinks &&
              ALL_CONCEPTS.map((c) =>
                c.crossLinks.map((cl) => {
                  const p1 = layout.coords[c.id];
                  const p2 = layout.coords[cl.targetId];
                  if (!p1 || !p2) return null;
                  const touchesSelected = c.id === selected.id || cl.targetId === selected.id;
                  const midX = (p1.x + p2.x) / 2;
                  const arcY = Math.min(p1.y, p2.y) - (touchesSelected ? 64 : 44);
                  const pathD = `M ${p1.x} ${p1.y - 24} Q ${midX} ${arcY}, ${p2.x} ${p2.y - 24}`;
                  return (
                    <path
                      key={`cross-${c.id}-${cl.targetId}`}
                      d={pathD}
                      fill="none"
                      stroke="#f59e0b"
                      strokeDasharray="5 5"
                      strokeWidth={touchesSelected ? 2.4 : 1}
                      strokeOpacity={touchesSelected ? 0.9 : 0.14}
                    />
                  );
                })
              )}

            {/* Concept Nodes */}
            {ALL_CONCEPTS.map((c) => {
              const pos = layout.coords[c.id];
              const isSelected = c.id === selected.id;
              const isAnc = ancestors.has(c.id);
              const isDesc = descendants.has(c.id);
              const visible = matchesFilter(c);
              const domain = MATH_DOMAINS[c.domain];
              const stars = getConceptAssessedStars(progress, c.id);
              const unlocked = isConceptUnlocked(c.id, progress);

              const borderCol = isSelected
                ? '#ffffff'
                : isAnc
                  ? '#38bdf8'
                  : isDesc
                    ? '#fbbf24'
                    : domain.colorHex;

              return (
                <g
                  key={c.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  opacity={visible ? (isSelected || isAnc || isDesc ? 1 : 0.72) : 0.2}
                  onClick={() => {
                    soundEngine.playPop(c.gradeNumeric);
                    setSelectedId(c.id);
                  }}
                  onDoubleClick={() => {
                    if (unlocked) {
                      soundEngine.playPortalOpen();
                      onSelectConcept(c);
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {isSelected && (
                    <rect
                      x={-72}
                      y={-34}
                      width={144}
                      height={68}
                      rx={16}
                      fill={domain.colorHex}
                      fillOpacity={0.22}
                    />
                  )}
                  <rect
                    x={-66}
                    y={-28}
                    width={132}
                    height={56}
                    rx={13}
                    fill={isSelected ? '#172554' : '#0f172a'}
                    stroke={borderCol}
                    strokeWidth={isSelected ? 2.5 : isAnc || isDesc ? 2 : 1.2}
                  />
                  {/* Domain accent pill */}
                  <rect
                    x={-58}
                    y={-20}
                    width={30}
                    height={14}
                    rx={5}
                    fill={domain.colorHex}
                    fillOpacity={0.25}
                  />
                  <text x={-43} y={-10} textAnchor="middle" fill={domain.colorHex} fontSize={9.5} fontWeight={800}>
                    G{c.grade}
                  </text>
                  {/* Stars */}
                  <text x={56} y={-10} textAnchor="end" fill="#fbbf24" fontSize={10}>
                    {'★'.repeat(stars)}
                    <tspan fill="#334155">{'★'.repeat(3 - stars)}</tspan>
                  </text>
                  {/* Title */}
                  <text x={0} y={9} textAnchor="middle" fill="#f8fafc" fontSize={10.8} fontWeight={700}>
                    {c.shortTitle.length > 19 ? `${c.shortTitle.slice(0, 18)}…` : c.shortTitle}
                  </text>
                  <text x={0} y={22} textAnchor="middle" fill="#94a3b8" fontSize={8.8}>
                    {domain.shortName}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Right-Side Dependency Lineage Inspector */}
      <div className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4 overflow-hidden">
        <div className="space-y-4 overflow-y-auto pr-1">
          <div className="flex items-center justify-between gap-2">
            <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${COGNITIVE_STAGES[selected.stage].badgeBg}`}>
              Grade {selected.grade} · {COGNITIVE_STAGES[selected.stage].name}
            </span>
            <span
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold"
              style={{
                color: MATH_DOMAINS[selected.domain].colorHex,
                backgroundColor: `${MATH_DOMAINS[selected.domain].colorHex}1f`,
              }}
            >
              {MATH_DOMAINS[selected.domain].name}
            </span>
          </div>

          <div>
            <h3 className="text-xl font-bold text-white leading-snug">{selected.title}</h3>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{selected.essentialQuestion}</p>
          </div>

          <div className="rounded-xl bg-slate-950/75 border border-white/10 px-3 py-2.5 text-center text-amber-200">
            <MathFormula math={selected.formulaSpotlight} />
          </div>

          {/* Cognitive Developmental Profile */}
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 uppercase tracking-wider">
              <Layers className="w-3.5 h-3.5" />
              Cognitive Development Stage
            </div>
            <div className="text-xs font-semibold text-white">
              {COGNITIVE_STAGES[selected.stage].piagetStage}
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {COGNITIVE_STAGES[selected.stage].pedagogyFocus}
            </p>
          </div>

          {/* Upstream Prerequisites */}
          <div>
            <div className="text-xs font-bold text-sky-300 mb-1.5">
              ← Direct Prerequisites ({selected.prerequisites.length}) · {ancestors.size} Total Roots
            </div>
            {selected.prerequisites.length === 0 ? (
              <div className="text-xs text-slate-400 italic">Foundational Kindergarten Entry Point!</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {selected.prerequisites.map((pid) => {
                  const p = CONCEPT_BY_ID[pid];
                  if (!p) return null;
                  return (
                    <button
                      key={pid}
                      onClick={() => {
                        soundEngine.playPop(p.gradeNumeric);
                        setSelectedId(pid);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/12 hover:bg-sky-500/25 border border-sky-400/30 text-xs text-sky-100 cursor-pointer transition"
                    >
                      G{p.grade}: {p.shortTitle}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Downstream Unlocks */}
          <div>
            <div className="text-xs font-bold text-amber-300 mb-1.5">
              → Directly Unlocks ({directUnlocks.length}) · {descendants.size} Downstream
            </div>
            {directUnlocks.length === 0 ? (
              <div className="text-xs text-amber-200/80 italic">
                Grade 12 Capstone Concept — Pinnacle of the K–12 Odyssey!
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {directUnlocks.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      soundEngine.playPop(u.gradeNumeric);
                      setSelectedId(u.id);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/12 hover:bg-amber-500/25 border border-amber-400/30 text-xs text-amber-100 cursor-pointer transition"
                  >
                    G{u.grade}: {u.shortTitle}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Cross-Domain Resonance Bridges */}
          {crossLinks.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-rose-300">✦ Cross-Domain Conceptual Bridges</div>
              {crossLinks.map((cl, i) => (
                <button
                  key={i}
                  onClick={() => {
                    soundEngine.playPop(cl.node.gradeNumeric);
                    setSelectedId(cl.node.id);
                  }}
                  className="w-full text-left rounded-xl bg-amber-500/8 hover:bg-amber-500/15 border border-amber-400/20 p-2.5 transition cursor-pointer"
                >
                  <div className="text-xs font-bold text-amber-200">
                    {cl.direction === 'out' ? 'Bridges to' : 'Grows from'} Grade {cl.node.grade}: {cl.node.shortTitle}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">{cl.relation}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Enter Studio CTA */}
        <div className="pt-2 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="flex items-center gap-1">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-3.5 h-3.5 ${
                    s <= getConceptAssessedStars(progress, selected.id)
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-600'
                  }`}
                />
              ))}
            </span>
            <span>Tip: Double-click any node to launch</span>
          </div>
          <button
            onClick={() => {
              if (isConceptUnlocked(selected.id, progress)) {
                soundEngine.playPortalOpen();
                onSelectConcept(selected);
              } else {
                soundEngine.playGentleNudge();
              }
            }}
            className={`w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              isConceptUnlocked(selected.id, progress)
                ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-110'
                : 'bg-slate-800 text-slate-400 border border-white/10'
            }`}
          >
            {isConceptUnlocked(selected.id, progress) ? (
              <>
                <Sparkles className="w-4 h-4" />
                Explore Concept Studio
                <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                Locked in Campaign Mode
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
