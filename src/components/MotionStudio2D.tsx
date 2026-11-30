import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Sparkles } from 'lucide-react';
import type { ConceptNode } from '../types/curriculum';
import { soundEngine } from '../audio/soundEngine';

interface MotionStudio2DProps {
  concept: ConceptNode;
  onInteracted: () => void;
}

/**
 * Interactive 2D Animated Visualizers ("Motion Studio") covering all 18 Motion2DType modes
 * with continuous Play/Pause animation progress, parameter sliders, and live synced math callouts.
 */
export const MotionStudio2D: React.FC<MotionStudio2DProps> = ({ concept, onInteracted }) => {
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState(0.65); // 0..1 animation scrubber
  const [paramA, setParamA] = useState(0);
  const [paramB, setParamB] = useState(0);

  // Sync defaults when concept changes
  useEffect(() => {
    const p = concept.motion2D.preset;
    const type = concept.motion2D.type;
    if (type === 'ten-frame-jump') {
      setParamA(p.count ?? 7);
      setParamB(p.target ?? 10);
    } else if (type === 'shape-sort-morph') {
      setParamA(p.sides ?? 4);
      setParamB(p.angle ?? 90);
    } else if (type === 'number-line-hop') {
      setParamA(p.start ?? 4);
      setParamB(p.jump ?? 5);
    } else if (type === 'base10-regroup') {
      setParamA(p.a ?? 27);
      setParamB(p.b ?? 15);
    } else if (type === 'balance-steps') {
      setParamA(p.a ?? 2);
      setParamB(p.b ?? 4);
    } else if (type === 'clock-ruler-sim') {
      setParamA(p.hours ?? 3);
      setParamB(p.minutes ?? 30);
    } else if (type === 'area-array') {
      setParamA(p.rows ?? 4);
      setParamB(p.cols ?? 6);
    } else if (type === 'fraction-morph') {
      setParamA(p.numA ?? 2);
      setParamB(p.denA ?? 3);
    } else if (type === 'ratio-scale') {
      setParamA(p.a ?? 2);
      setParamB(p.scale ?? 3);
    } else if (type === 'data-distribution') {
      setParamA(p.mode ?? 0);
      setParamB(p.outlier ?? 36);
    } else if (type === 'linear-slope') {
      setParamA(p.m ?? 2);
      setParamB(p.b ?? 1);
    } else if (type === 'pythagoras-proof') {
      setParamA(p.a ?? 3);
      setParamB(p.b ?? 4);
    } else if (type === 'quadratic-morph') {
      setParamA(p.a ?? -1);
      setParamB(p.h ?? 2);
    } else if (type === 'exponential-curve') {
      setParamA(p.base ?? 1.6);
      setParamB(p.showLog ?? 0);
    } else if (type === 'unit-circle-sim') {
      setParamA(p.amp ?? 1);
      setParamB(p.freq ?? 1);
    } else if (type === 'vector-transform') {
      setParamA(p.a ?? 1.4);
      setParamB(p.b ?? 0.5);
    } else if (type === 'calculus-tangent') {
      setParamA(p.xPos ?? 1.5);
      setParamB(p.hGap ?? 1.2);
    } else if (type === 'calculus-integral') {
      setParamA(p.slices ?? 10);
      setParamB(p.upper ?? 3);
    }
    setPhase(0.5);
    setPlaying(true);
  }, [concept.id]);

  // Smooth RAF timeline scrubber
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setPhase((prev) => (prev + dt * 0.18) % 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const type = concept.motion2D.type;

  const renderCanvasSVG = () => {
    // 1. TEN-FRAME SUBITIZING ANIMATION
    if (type === 'ten-frame-jump') {
      const count = Math.max(0, Math.min(10, Math.round(paramA)));
      const shown = Math.min(count, Math.ceil(phase * (count + 1)));
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="34" textAnchor="middle" fill="#fde68a" fontSize="18" fontWeight="700">
            Ten-Frame Friends: {count} filled + {10 - count} empty = 10
          </text>
          <rect x="115" y="65" width="410" height="175" rx="20" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
            const col = i % 5;
            const row = Math.floor(i / 5);
            const cx = 160 + col * 80;
            const cy = 112 + row * 80;
            const lit = i < shown;
            return (
              <g key={i}>
                <rect x={cx - 32} y={cy - 32} width="64" height="64" rx="14" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
                {lit && (
                  <>
                    <circle cx={cx} cy={cy} r="22" fill={row === 0 ? '#34d399' : '#fbbf24'} opacity="0.25" />
                    <circle cx={cx} cy={cy} r="15" fill={row === 0 ? '#34d399' : '#fbbf24'} />
                    <circle cx={cx - 4} cy={cy - 4} r="4" fill="#ffffff" opacity="0.65" />
                  </>
                )}
              </g>
            );
          })}
          <text x="320" y="282" textAnchor="middle" fill="#94a3b8" fontSize="14">
            {count >= 5 ? `Top row of 5 full + ${count - 5} on bottom row = ${count}!` : `${count} berries so far — ${5 - count} more to finish the top 5!`}
          </text>
        </svg>
      );
    }

    // 2. SHAPE ROTATION & SYMMETRY MORPH
    if (type === 'shape-sort-morph') {
      const sides = Math.max(3, Math.min(8, Math.round(paramA)));
      const deg = Math.round(paramB + phase * 180) % 360;
      const rad = (deg * Math.PI) / 180;
      const R = 90;
      const pts = Array.from({ length: sides }, (_, i) => {
        const a = rad + (i * Math.PI * 2) / sides - Math.PI / 2;
        return `${320 + Math.cos(a) * R},${162 + Math.sin(a) * R}`;
      }).join(' ');
      const names: Record<number, string> = { 3: 'Triangle', 4: 'Square', 5: 'Pentagon', 6: 'Hexagon', 7: 'Heptagon', 8: 'Octagon' };
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <circle cx="320" cy="162" r="108" fill="none" stroke="#334155" strokeDasharray="5 5" />
          {/* Mirror symmetry axis */}
          <line x1="320" y1="35" x2="320" y2="290" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="6 6" opacity="0.6" />
          <polygon points={pts} fill="#a78bfa" fillOpacity="0.28" stroke="#c4b5fd" strokeWidth="3.5" strokeLinejoin="round" />
          {pts.split(' ').map((pt, i) => {
            const [x, y] = pt.split(',').map(Number);
            return <circle key={i} cx={x} cy={y} r="5.5" fill="#fbbf24" />;
          })}
          <text x="320" y="30" textAnchor="middle" fill="#f8fafc" fontSize="16" fontWeight="700">
            Regular {names[sides] ?? `${sides}-gon`} · {sides} Sides · Rotated {deg}° (Identity Unchanged!)
          </text>
          <text x="320" y="302" textAnchor="middle" fill="#94a3b8" fontSize="13">
            Interior Angle = {(((sides - 2) * 180) / sides).toFixed(0)}° · Lines of Mirror Symmetry = {sides}
          </text>
        </svg>
      );
    }

    // 3. NUMBER LINE HOP (POSITIVE & NEGATIVE)
    if (type === 'number-line-hop') {
      const allowNeg = Boolean(concept.motion2D.preset.allowNegative);
      const min = allowNeg ? -10 : 0;
      const max = allowNeg ? 10 : 16;
      const start = Math.max(min, Math.min(max, Math.round(paramA)));
      const jump = Math.round(paramB);
      const end = Math.max(min, Math.min(max, start + jump));
      const toX = (n: number) => 60 + ((n - min) / (max - min)) * 520;
      const sx = toX(start);
      const ex = toX(end);
      const mx = (sx + ex) / 2;
      const curX = sx + (ex - sx) * phase;
      const curY = 200 - Math.sin(phase * Math.PI) * 95;
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="36" textAnchor="middle" fill="#fde68a" fontSize="20" fontWeight="700">
            {start} {jump >= 0 ? '+' : '−'} {Math.abs(jump)} = {end}
          </text>
          <line x1="40" y1="200" x2="600" y2="200" stroke="#64748b" strokeWidth="3" />
          {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => {
            const x = toX(n);
            return (
              <g key={n}>
                <line x1={x} y1={n === 0 ? 184 : 192} x2={x} y2={n === 0 ? 216 : 208} stroke={n === 0 ? '#f472b6' : '#94a3b8'} strokeWidth={n === 0 ? 3 : 1.5} />
                {(n % 2 === 0 || max - min <= 14) && (
                  <text x={x} y="236" textAnchor="middle" fill={n === end ? '#fbbf24' : n === start ? '#34d399' : '#94a3b8'} fontSize="12" fontWeight={n === start || n === end ? '800' : '500'}>
                    {n}
                  </text>
                )}
              </g>
            );
          })}
          {/* Jump Arc */}
          <path d={`M ${sx} 200 Q ${mx} 60 ${ex} 200`} fill="none" stroke={jump >= 0 ? '#34d399' : '#f472b6'} strokeWidth="3.5" strokeDasharray="7 5" />
          {/* Moving Glowing Frog/Orb */}
          <circle cx={curX} cy={curY} r="13" fill="#fbbf24" />
          <circle cx={curX} cy={curY} r="22" fill="#fbbf24" opacity="0.22" />
          <text x="320" y="286" textAnchor="middle" fill="#cbd5e1" fontSize="13">
            Start at {start} · Hop {Math.abs(jump)} steps {jump >= 0 ? 'RIGHT (Positive)' : 'LEFT (Negative)'} → Land on {end}!
          </text>
        </svg>
      );
    }

    // 4. BASE-10 REGROUPING ANIMATION
    if (type === 'base10-regroup') {
      const a = Math.max(10, Math.min(180, Math.round(paramA)));
      const b = Math.max(5, Math.min(120, Math.round(paramB)));
      const total = a + b;
      const onesSum = (a % 10) + (b % 10);
      const carry = onesSum >= 10 ? 1 : 0;
      const t = Math.min(1, phase * 1.4);
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="34" textAnchor="middle" fill="#fde68a" fontSize="19" fontWeight="700">
            {a} + {b} = {total} {carry ? '✦ (10 Ones Regroup into +1 Ten!)' : ''}
          </text>
          {/* Left Panel: Number A */}
          <rect x="45" y="60" width="170" height="190" rx="16" fill="#0f172a" stroke="#38bdf8" strokeOpacity="0.4" />
          <text x="130" y="84" textAnchor="middle" fill="#38bdf8" fontSize="14" fontWeight="700">First: {a}</text>
          <text x="130" y="132" textAnchor="middle" fill="#e2e8f0" fontSize="13">{Math.floor(a / 100)} Hundreds</text>
          <text x="130" y="164" textAnchor="middle" fill="#7dd3fc" fontSize="13">{Math.floor((a % 100) / 10)} Tens</text>
          <text x="130" y="196" textAnchor="middle" fill="#6ee7b7" fontSize="13">{a % 10} Ones</text>

          {/* Center Panel: Number B */}
          <rect x="235" y="60" width="170" height="190" rx="16" fill="#0f172a" stroke="#fbbf24" strokeOpacity="0.4" />
          <text x="320" y="84" textAnchor="middle" fill="#fbbf24" fontSize="14" fontWeight="700">Add: +{b}</text>
          <text x="320" y="132" textAnchor="middle" fill="#e2e8f0" fontSize="13">{Math.floor(b / 100)} Hundreds</text>
          <text x="320" y="164" textAnchor="middle" fill="#7dd3fc" fontSize="13">{Math.floor((b % 100) / 10)} Tens</text>
          <text x="320" y="196" textAnchor="middle" fill="#6ee7b7" fontSize="13">{b % 10} Ones</text>

          {/* Right Panel: Combined & Regrouped */}
          <rect x="425" y="60" width="170" height="190" rx="16" fill="#0f172a" stroke="#34d399" strokeWidth="2" />
          <text x="510" y="84" textAnchor="middle" fill="#34d399" fontSize="15" fontWeight="800">Total: {total}</text>
          <text x="510" y="132" textAnchor="middle" fill="#fde68a" fontSize="14" fontWeight="700">{Math.floor(total / 100)} Hundreds</text>
          <text x="510" y="164" textAnchor="middle" fill="#7dd3fc" fontSize="14" fontWeight="700">{Math.floor((total % 100) / 10)} Tens</text>
          <text x="510" y="196" textAnchor="middle" fill="#6ee7b7" fontSize="14" fontWeight="700">{total % 10} Ones</text>

          {/* Animated Trade Particle */}
          {carry === 1 && (
            <g transform={`translate(${180 + t * 290}, ${225 - Math.sin(t * Math.PI) * 55})`}>
              <rect x="-38" y="-12" width="76" height="24" rx="12" fill="#34d399" />
              <text x="0" y="4" textAnchor="middle" fill="#06281e" fontSize="11" fontWeight="800">10 → 1 Ten</text>
            </g>
          )}
          <text x="320" y="286" textAnchor="middle" fill="#94a3b8" fontSize="13">
            Expanded sum: ({Math.floor(a / 10) * 10} + {Math.floor(b / 10) * 10}) + ({a % 10} + {b % 10}) = {total}!
          </text>
        </svg>
      );
    }

    // 5. ALGEBRAIC BALANCE STEP-BY-STEP UNWRAPPER
    if (type === 'balance-steps') {
      const coeff = Math.max(1, Math.min(4, Math.round(paramA)));
      const addB = Math.max(1, Math.min(9, Math.round(paramB)));
      const solX = 4;
      const rhs = coeff * solX + addB;
      const step = phase < 0.35 ? 0 : phase < 0.7 ? 1 : 2;
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="34" textAnchor="middle" fill="#fde68a" fontSize="18" fontWeight="700">
            {step === 0
              ? `Step 1 (Original Balance): ${coeff}x + ${addB} = ${rhs}`
              : step === 1
                ? `Step 2 (Subtract ${addB} from BOTH pans): ${coeff}x = ${rhs - addB}`
                : `Step 3 (Divide BOTH pans by ${coeff}): x = ${solX}!`}
          </text>
          {/* Fulcrum & Level Beam */}
          <polygon points="320,175 295,255 345,255" fill="#fbbf24" opacity="0.85" />
          <rect x="95" y="162" width="450" height="12" rx="6" fill="#34d399" />

          {/* Left Pan Contents */}
          <g transform="translate(175, 110)">
            {Array.from({ length: step === 2 ? 1 : coeff }).map((_, i) => (
              <g key={i} transform={`translate(${i * 42 - 36}, 0)`}>
                <rect x="0" y="10" width="36" height="36" rx="8" fill="#a78bfa" />
                <text x="18" y="34" textAnchor="middle" fill="#fff" fontWeight="800" fontSize="15">x</text>
              </g>
            ))}
            {step === 0 && (
              <g transform="translate(88, 12)">
                <rect x="0" y="0" width="52" height="34" rx="8" fill="#38bdf8" />
                <text x="26" y="22" textAnchor="middle" fill="#082f49" fontWeight="800" fontSize="14">+{addB}</text>
              </g>
            )}
          </g>

          {/* Right Pan Total */}
          <g transform="translate(455, 114)">
            <rect x="-46" y="0" width="92" height="42" rx="10" fill="#fbbf24" />
            <text x="0" y="27" textAnchor="middle" fill="#451a03" fontWeight="800" fontSize="18">
              {step === 0 ? rhs : step === 1 ? rhs - addB : solX}
            </text>
          </g>

          <text x="320" y="290" textAnchor="middle" fill="#94a3b8" fontSize="13">
            Every legal move transforms BOTH sides identically, keeping the balance beam level!
          </text>
        </svg>
      );
    }

    // 6. GEAR-LINKED CLOCK & RULER
    if (type === 'clock-ruler-sim') {
      const baseH = Math.max(1, Math.min(12, Math.round(paramA)));
      const totalMins = Math.round(paramB + phase * 60) % 60;
      const hrAngle = (((baseH % 12) + totalMins / 60) / 12) * Math.PI * 2 - Math.PI / 2;
      const minAngle = (totalMins / 60) * Math.PI * 2 - Math.PI / 2;
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <g transform="translate(195, 160)">
            <circle r="108" fill="#0f172a" stroke="#fbbf24" strokeWidth="6" />
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
              const a = (n / 12) * Math.PI * 2 - Math.PI / 2;
              return (
                <text key={n} x={Math.cos(a) * 84} y={Math.sin(a) * 84 + 5} textAnchor="middle" fill="#e2e8f0" fontSize="14" fontWeight="700">
                  {n}
                </text>
              );
            })}
            <line x1="0" y1="0" x2={Math.cos(minAngle) * 74} y2={Math.sin(minAngle) * 74} stroke="#38bdf8" strokeWidth="5" strokeLinecap="round" />
            <line x1="0" y1="0" x2={Math.cos(hrAngle) * 48} y2={Math.sin(hrAngle) * 48} stroke="#34d399" strokeWidth="7" strokeLinecap="round" />
            <circle r="7" fill="#fef08a" />
          </g>
          <text x="455" y="128" textAnchor="middle" fill="#fde68a" fontSize="38" fontWeight="800" className="font-mono-math">
            {baseH}:{totalMins.toString().padStart(2, '0')}
          </text>
          <text x="455" y="168" textAnchor="middle" fill="#38bdf8" fontSize="14">
            Minute hand = {totalMins}/60 of a full turn
          </text>
          <text x="455" y="198" textAnchor="middle" fill="#34d399" fontSize="14">
            Hour hand glides smoothly between {baseH} & {(baseH % 12) + 1}!
          </text>
        </svg>
      );
    }

    // 7. AREA ARRAY & DISTRIBUTIVE SPLIT
    if (type === 'area-array') {
      const rows = Math.max(1, Math.min(7, Math.round(paramA)));
      const cols = Math.max(2, Math.min(9, Math.round(paramB)));
      const split = Math.max(1, Math.min(cols - 1, Math.round(cols * 0.55)));
      const gap = Math.sin(phase * Math.PI) * 28;
      const cell = 32;
      const startX = 320 - ((cols * cell + gap) / 2);
      const startY = 165 - (rows * cell) / 2;
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="34" textAnchor="middle" fill="#fde68a" fontSize="18" fontWeight="700">
            {rows} × {cols} = ({rows} × {split}) + ({rows} × {cols - split}) = {rows * split} + {rows * (cols - split)} = {rows * cols}
          </text>
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const isRight = c >= split;
              return (
                <rect
                  key={`${r}-${c}`}
                  x={startX + c * cell + (isRight ? gap : 0)}
                  y={startY + r * cell}
                  width={cell - 4}
                  height={cell - 4}
                  rx="6"
                  fill={isRight ? '#fbbf24' : '#38bdf8'}
                  fillOpacity="0.82"
                />
              );
            })
          )}
          <text x="320" y="294" textAnchor="middle" fill="#94a3b8" fontSize="13">
            Perimeter = {2 * (rows + cols)} units · Area = {rows * cols} square units (Distributive Law in motion!)
          </text>
        </svg>
      );
    }

    // 8. FRACTION BAR EQUIVALENCE & NUMBER LINE MORPH
    if (type === 'fraction-morph') {
      const den = Math.max(2, Math.min(8, Math.round(paramB)));
      const num = Math.max(1, Math.min(den, Math.round(paramA)));
      const mult = phase < 0.33 ? 1 : phase < 0.66 ? 2 : 3;
      const barW = 460;
      const x0 = 90;
      const val = num / den;
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="34" textAnchor="middle" fill="#fde68a" fontSize="19" fontWeight="700">
            {num}/{den} = {num * mult}/{den * mult} = {(val * 100).toFixed(1)}% ({val.toFixed(2)})
          </text>
          {/* Original Fraction Bar */}
          <text x={x0} y="76" fill="#38bdf8" fontSize="12" fontWeight="700">Original ({num}/{den})</text>
          {Array.from({ length: den }).map((_, i) => (
            <rect
              key={`a-${i}`}
              x={x0 + (i * barW) / den}
              y="86"
              width={barW / den - 2}
              height="46"
              rx="6"
              fill={i < num ? '#38bdf8' : '#1e293b'}
              stroke="#0f172a"
              strokeWidth="2"
            />
          ))}
          {/* Subdivided Equivalent Bar */}
          <text x={x0} y="166" fill="#fbbf24" fontSize="12" fontWeight="700">
            Sliced {mult}× Finer ({num * mult}/{den * mult}) — Exact Same Length!
          </text>
          {Array.from({ length: den * mult }).map((_, i) => (
            <rect
              key={`b-${i}`}
              x={x0 + (i * barW) / (den * mult)}
              y="176"
              width={barW / (den * mult) - 1.5}
              height="46"
              rx="4"
              fill={i < num * mult ? '#fbbf24' : '#1e293b'}
              stroke="#0f172a"
              strokeWidth="1.5"
            />
          ))}
          {/* Alignment Laser onto Number Line */}
          <line x1={x0 + val * barW} y1="80" x2={x0 + val * barW} y2="275" stroke="#34d399" strokeWidth="2.5" strokeDasharray="5 4" />
          <line x1={x0} y1="268" x2={x0 + barW} y2="268" stroke="#64748b" strokeWidth="3" />
          <circle cx={x0 + val * barW} cy="268" r="7" fill="#34d399" />
          <text x={x0} y="294" textAnchor="middle" fill="#94a3b8" fontSize="12">0</text>
          <text x={x0 + barW} y="294" textAnchor="middle" fill="#94a3b8" fontSize="12">1</text>
          <text x={x0 + val * barW} y="294" textAnchor="middle" fill="#34d399" fontSize="13" fontWeight="800">
            {num}/{den}
          </text>
        </svg>
      );
    }

    // 9. RATIO DOUBLE NUMBER LINE & PAINT MIXER
    if (type === 'ratio-scale') {
      const blue = Math.max(1, Math.min(5, Math.round(paramA)));
      const yellow = 3;
      const k = 1 + Math.round(phase * Math.max(2, paramB));
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="34" textAnchor="middle" fill="#fde68a" fontSize="18" fontWeight="700">
            Proportional Scaling (×{k}): {blue} : {yellow} = {blue * k} : {yellow * k}
          </text>
          {/* Parallel Double Number Lines */}
          <text x="45" y="122" fill="#38bdf8" fontSize="13" fontWeight="700">Blue</text>
          <line x1="95" y1="118" x2="575" y2="118" stroke="#38bdf8" strokeWidth="3" />
          <text x="45" y="198" fill="#fbbf24" fontSize="13" fontWeight="700">Yellow</text>
          <line x1="95" y1="194" x2="575" y2="194" stroke="#fbbf24" strokeWidth="3" />
          {[0, 1, 2, 3, 4, 5].map((step) => {
            const x = 105 + step * 90;
            const active = step === k;
            return (
              <g key={step}>
                <line x1={x} y1="108" x2={x} y2="204" stroke={active ? '#34d399' : '#334155'} strokeWidth={active ? 3 : 1.5} strokeDasharray={active ? '' : '4 4'} />
                <circle cx={x} cy="118" r={active ? 8 : 5} fill="#38bdf8" />
                <text x={x} y="96" textAnchor="middle" fill="#e0f2fe" fontSize="13" fontWeight={active ? '800' : '500'}>{blue * step}</text>
                <circle cx={x} cy="194" r={active ? 8 : 5} fill="#fbbf24" />
                <text x={x} y="226" textAnchor="middle" fill="#fef3c7" fontSize="13" fontWeight={active ? '800' : '500'}>{yellow * step}</text>
              </g>
            );
          })}
          <text x="320" y="280" textAnchor="middle" fill="#34d399" fontSize="14" fontWeight="700">
            Unit Rate = {(yellow / blue).toFixed(2)} Yellow per 1 Blue — Color Shade Stays 100% Locked!
          </text>
        </svg>
      );
    }

    // 10. DATA DISTRIBUTION (Bar Chart / Outlier Mean vs Median / Regression / Normal Bell Z-Score)
    if (type === 'data-distribution') {
      const mode = Math.round(paramA);
      if (mode === 3) {
        // Normal Bell Curve with Z-score sweeper!
        const zLim = -2.5 + phase * 5.0;
        const pts: string[] = [];
        const fillPts: string[] = ['M 70 250'];
        for (let i = 0; i <= 100; i++) {
          const z = -3.2 + (i / 100) * 6.4;
          const x = 320 + z * 78;
          const y = 250 - Math.exp(-0.5 * z * z) * 175;
          pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
          if (z <= zLim) fillPts.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
        }
        const zX = 320 + zLim * 78;
        fillPts.push(`L ${zX.toFixed(1)} 250 Z`);
        // Fast Abramowitz-Stegun normal CDF approx
        const erf = (x: number) => {
          const s = x >= 0 ? 1 : -1;
          const ax = Math.abs(x);
          const t = 1 / (1 + 0.3275911 * ax);
          const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-ax * ax);
          return s * y;
        };
        const cdf = 0.5 * (1 + erf(zLim / Math.SQRT2));
        return (
          <svg viewBox="0 0 640 320" className="w-full h-full">
            <text x="320" y="34" textAnchor="middle" fill="#fde68a" fontSize="18" fontWeight="700">
              Standard Normal N(0, 1) · P(Z ≤ {zLim.toFixed(2)}) = {(cdf * 100).toFixed(1)}%
            </text>
            <path d={fillPts.join(' ')} fill="#38bdf8" fillOpacity="0.32" />
            <polyline points={pts.join(' ')} fill="none" stroke="#f472b6" strokeWidth="3.5" />
            <line x1="60" y1="250" x2="580" y2="250" stroke="#64748b" strokeWidth="2" />
            <line x1={zX} y1="60" x2={zX} y2="256" stroke="#fbbf24" strokeWidth="2.5" strokeDasharray="5 4" />
            {[-3, -2, -1, 0, 1, 2, 3].map((z) => (
              <text key={z} x={320 + z * 78} y="274" textAnchor="middle" fill="#94a3b8" fontSize="12">
                {z === 0 ? 'μ' : `${z > 0 ? '+' : ''}${z}σ`}
              </text>
            ))}
            <text x="320" y="302" textAnchor="middle" fill="#cbd5e1" fontSize="12">
              68% within ±1σ · 95% within ±2σ · 99.7% within ±3σ
            </text>
          </svg>
        );
      }
      if (mode === 2) {
        // Scatterplot & Regression Line with Residuals
        const slope = 0.4 + phase * 1.1;
        const dots = [
          { x: 1, y: 2.2 }, { x: 2, y: 3.1 }, { x: 3, y: 3.8 }, { x: 4, y: 5.0 },
          { x: 5, y: 5.6 }, { x: 6, y: 6.9 }, { x: 7, y: 7.5 },
        ];
        const toX = (x: number) => 90 + x * 64;
        const toY = (y: number) => 260 - y * 24;
        const sse = dots.reduce((acc, d) => acc + Math.pow(d.y - (slope * d.x + 1.1), 2), 0);
        return (
          <svg viewBox="0 0 640 320" className="w-full h-full">
            <text x="320" y="32" textAnchor="middle" fill="#fde68a" fontSize="17" fontWeight="700">
              Least-Squares Fit: ŷ = {slope.toFixed(2)}x + 1.10 · Sum Squared Error = {sse.toFixed(2)}
            </text>
            <line x1="80" y1="260" x2="570" y2="260" stroke="#475569" strokeWidth="2" />
            <line x1="90" y1="55" x2="90" y2="265" stroke="#475569" strokeWidth="2" />
            <line x1={toX(0.5)} y1={toY(slope * 0.5 + 1.1)} x2={toX(7.5)} y2={toY(slope * 7.5 + 1.1)} stroke="#38bdf8" strokeWidth="3" />
            {dots.map((d, i) => {
              const pred = slope * d.x + 1.1;
              return (
                <g key={i}>
                  <line x1={toX(d.x)} y1={toY(d.y)} x2={toX(d.x)} y2={toY(pred)} stroke="#f43f5e" strokeWidth="2" strokeDasharray="3 3" />
                  <circle cx={toX(d.x)} cy={toY(d.y)} r="6" fill="#fbbf24" />
                </g>
              );
            })}
            <text x="320" y="295" textAnchor="middle" fill="#94a3b8" fontSize="12">
              Red vertical dashes are Residuals (y − ŷ) — optimal regression minimizes their squared sum!
            </text>
          </svg>
        );
      }
      // Bar Chart & Outlier Mean vs Median
      const outlier = Math.round(18 + phase * Math.max(20, paramB));
      const vals = [12, 14, 15, 16, outlier];
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const median = 15;
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="32" textAnchor="middle" fill="#fde68a" fontSize="18" fontWeight="700">
            Outlier Impact: Mean = {mean.toFixed(1)} (pulled!) vs. Median = {median} (steady!)
          </text>
          {vals.map((v, i) => {
            const h = Math.min(185, v * 3.1);
            const x = 115 + i * 95;
            return (
              <g key={i}>
                <rect x={x} y={250 - h} width="58" height={h} rx="8" fill={i === 4 ? '#f472b6' : '#38bdf8'} fillOpacity="0.82" />
                <text x={x + 29} y={242 - h} textAnchor="middle" fill="#fff" fontSize="13" fontWeight="700">{v}</text>
              </g>
            );
          })}
          <line x1="85" y1={250 - mean * 3.1} x2="575" y2={250 - mean * 3.1} stroke="#fbbf24" strokeWidth="2.5" strokeDasharray="6 4" />
          <line x1="85" y1={250 - median * 3.1} x2="575" y2={250 - median * 3.1} stroke="#34d399" strokeWidth="2.5" />
          <text x="320" y="292" textAnchor="middle" fill="#94a3b8" fontSize="12">
            Green solid = Median ({median}) · Gold dashed = Mean ({mean.toFixed(1)})
          </text>
        </svg>
      );
    }

    // 11. LINEAR SLOPE RISE/RUN STAIRCASE
    if (type === 'linear-slope') {
      const m = paramA;
      const b = paramB;
      const toX = (x: number) => 320 + x * 46;
      const toY = (y: number) => 170 - y * 26;
      const xSample = -2 + phase * 4;
      const y1 = m * xSample + b;
      const y2 = m * (xSample + 1) + b;
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="28" textAnchor="middle" fill="#fde68a" fontSize="18" fontWeight="700">
            y = {m.toFixed(1)}x {b >= 0 ? '+' : '−'} {Math.abs(b).toFixed(1)} · Slope m = Rise/Run = {m.toFixed(1)}/1
          </text>
          <line x1="60" y1="170" x2="580" y2="170" stroke="#475569" strokeWidth="2" />
          <line x1="320" y1="44" x2="320" y2="296" stroke="#475569" strokeWidth="2" />
          {/* Main Line */}
          <line x1={toX(-5)} y1={toY(m * -5 + b)} x2={toX(5)} y2={toY(m * 5 + b)} stroke="#38bdf8" strokeWidth="3.5" />
          {/* Sliding Rise/Run Triangle */}
          <polyline
            points={`${toX(xSample)},${toY(y1)} ${toX(xSample + 1)},${toY(y1)} ${toX(xSample + 1)},${toY(y2)}`}
            fill="none"
            stroke="#34d399"
            strokeWidth="3"
          />
          <circle cx={toX(0)} cy={toY(b)} r="7" fill="#fbbf24" />
          <text x={toX(0) + 12} y={toY(b) + 4} fill="#fde68a" fontSize="12" fontWeight="700">(0, {b.toFixed(1)})</text>
          <circle cx={toX(xSample)} cy={toY(y1)} r="5.5" fill="#34d399" />
          <circle cx={toX(xSample + 1)} cy={toY(y2)} r="5.5" fill="#34d399" />
        </svg>
      );
    }

    // 12. PYTHAGOREAN REARRANGEMENT VISUAL PROOF
    if (type === 'pythagoras-proof') {
      const a = Math.max(1.5, Math.min(4.5, paramA));
      const b = Math.max(1.5, Math.min(4.5, paramB));
      const c = Math.hypot(a, b);
      const scale = 200 / (a + b);
      const sa = a * scale;
      const sb = b * scale;
      const morph = Math.sin(phase * Math.PI); // 0 = c^2 square view, 1 = a^2 + b^2 view!
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="30" textAnchor="middle" fill="#fde68a" fontSize="18" fontWeight="700">
            Visual Proof: a² ({(a * a).toFixed(1)}) + b² ({(b * b).toFixed(1)}) = c² ({(c * c).toFixed(1)})
          </text>
          <g transform="translate(220, 60)">
            <rect x="0" y="0" width={sa + sb} height={sa + sb} fill="#0f172a" stroke="#94a3b8" strokeWidth="2.5" />
            {morph < 0.5 ? (
              <>
                {/* Tilted c^2 center */}
                <polygon
                  points={`${sa},0 ${sa + sb},${sa} ${sb},${sa + sb} 0,${sb}`}
                  fill="#fbbf24"
                  fillOpacity="0.45"
                  stroke="#fde047"
                  strokeWidth="2.5"
                />
                <text x={(sa + sb) / 2} y={(sa + sb) / 2 + 6} textAnchor="middle" fill="#fef08a" fontSize="22" fontWeight="800">
                  c² = {(c * c).toFixed(1)}
                </text>
                {/* Four corner triangles */}
                <polygon points={`0,0 ${sa},0 0,${sb}`} fill="#38bdf8" fillOpacity="0.65" />
                <polygon points={`${sa},0 ${sa + sb},0 ${sa + sb},${sa}`} fill="#38bdf8" fillOpacity="0.65" />
                <polygon points={`${sa + sb},${sa} ${sa + sb},${sa + sb} ${sb},${sa + sb}`} fill="#38bdf8" fillOpacity="0.65" />
                <polygon points={`0,${sb} ${sb},${sa + sb} 0,${sa + sb}`} fill="#38bdf8" fillOpacity="0.65" />
              </>
            ) : (
              <>
                {/* Rearranged into a^2 + b^2 + two a×b rectangles (4 triangles!) */}
                <rect x="0" y="0" width={sa} height={sa} fill="#34d399" fillOpacity="0.5" stroke="#6ee7b7" strokeWidth="2" />
                <text x={sa / 2} y={sa / 2 + 5} textAnchor="middle" fill="#fff" fontSize="16" fontWeight="800">a²</text>
                <rect x={sa} y={sa} width={sb} height={sb} fill="#a78bfa" fillOpacity="0.5" stroke="#c4b5fd" strokeWidth="2" />
                <text x={sa + sb / 2} y={sa + sb / 2 + 5} textAnchor="middle" fill="#fff" fontSize="16" fontWeight="800">b²</text>
                <rect x={sa} y="0" width={sb} height={sa} fill="#38bdf8" fillOpacity="0.65" stroke="#0f172a" />
                <rect x="0" y={sa} width={sa} height={sb} fill="#38bdf8" fillOpacity="0.65" stroke="#0f172a" />
              </>
            )}
          </g>
          <text x="320" y="294" textAnchor="middle" fill="#94a3b8" fontSize="13">
            The same 4 blue triangles shift inside the same (a+b)² box — proving empty space c² ≡ a² + b²!
          </text>
        </svg>
      );
    }

    // 13. QUADRATIC VERTEX MORPH
    if (type === 'quadratic-morph') {
      const a = paramA === 0 ? -0.5 : paramA;
      const h = paramB;
      const k = -2 + Math.sin(phase * Math.PI * 2) * 3.5;
      const toX = (x: number) => 320 + x * 46;
      const toY = (y: number) => 170 - y * 24;
      const pts: string[] = [];
      for (let i = 0; i <= 80; i++) {
        const x = -5 + (i / 80) * 10;
        const y = a * (x - h) * (x - h) + k;
        if (y > -6 && y < 7) pts.push(`${toX(x).toFixed(1)},${toY(y).toFixed(1)}`);
      }
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="28" textAnchor="middle" fill="#fde68a" fontSize="18" fontWeight="700">
            y = {a.toFixed(1)}(x − {h.toFixed(1)})² {k >= 0 ? '+' : '−'} {Math.abs(k).toFixed(1)} · Vertex ({h.toFixed(1)}, {k.toFixed(1)})
          </text>
          <line x1="60" y1="170" x2="580" y2="170" stroke="#475569" strokeWidth="2" />
          <line x1="320" y1="45" x2="320" y2="295" stroke="#475569" strokeWidth="2" />
          <line x1={toX(h)} y1="45" x2={toX(h)} y2="295" stroke="#a78bfa" strokeDasharray="5 5" />
          <polyline points={pts.join(' ')} fill="none" stroke="#fbbf24" strokeWidth="3.5" />
          <circle cx={toX(h)} cy={toY(k)} r="7.5" fill="#34d399" />
          <text x={toX(h) + 12} y={toY(k) - 8} fill="#6ee7b7" fontSize="12" fontWeight="700">Vertex (h, k)</text>
        </svg>
      );
    }

    // 14. EXPONENTIAL & LOGARITHM MIRROR
    if (type === 'exponential-curve') {
      const base = Math.max(0.4, Math.min(2.5, paramA));
      const showLog = paramB >= 0.5;
      const toX = (x: number) => 280 + x * 46;
      const toY = (y: number) => 210 - y * 30;
      const expPts: string[] = [];
      const logPts: string[] = [];
      for (let i = 0; i <= 70; i++) {
        const x = -3.5 + (i / 70) * 7.5;
        const y = Math.pow(base, x);
        if (y < 7) expPts.push(`${toX(x).toFixed(1)},${toY(y).toFixed(1)}`);
        if (showLog && x > 0.08 && Math.abs(base - 1) > 0.05) {
          const ly = Math.log(x) / Math.log(base);
          if (ly > -4 && ly < 6) logPts.push(`${toX(x).toFixed(1)},${toY(ly).toFixed(1)}`);
        }
      }
      const xDot = -1 + phase * 3.5;
      const yDot = Math.pow(base, xDot);
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="28" textAnchor="middle" fill="#fde68a" fontSize="18" fontWeight="700">
            y = ({base.toFixed(2)})ˣ {showLog ? ` & Inverse Mirror y = log_${base.toFixed(1)}(x)` : ''}
          </text>
          <line x1="60" y1="210" x2="580" y2="210" stroke="#475569" strokeWidth="2" />
          <line x1="280" y1="45" x2="280" y2="295" stroke="#475569" strokeWidth="2" />
          {showLog && (
            <line x1={toX(-3)} y1={toY(-3)} x2={toX(5)} y2={toY(5)} stroke="#94a3b8" strokeDasharray="5 5" opacity="0.6" />
          )}
          <polyline points={expPts.join(' ')} fill="none" stroke="#f472b6" strokeWidth="3.5" />
          {showLog && <polyline points={logPts.join(' ')} fill="none" stroke="#38bdf8" strokeWidth="3.5" />}
          {yDot < 6.5 && <circle cx={toX(xDot)} cy={toY(yDot)} r="7" fill="#fbbf24" />}
        </svg>
      );
    }

    // 15. UNIT CIRCLE TO SINE WAVE UNROLLER
    if (type === 'unit-circle-sim') {
      const amp = Math.max(0.5, Math.min(1.4, paramA));
      const freq = Math.max(0.5, Math.min(2.5, paramB));
      const theta = phase * Math.PI * 2;
      const R = 68 * amp;
      const cx = 148;
      const cy = 165;
      const px = cx + Math.cos(theta) * R;
      const py = cy - Math.sin(theta) * R;
      const wavePts: string[] = [];
      for (let i = 0; i <= 90; i++) {
        const u = i / 90;
        const wx = 270 + u * 310;
        const wy = cy - Math.sin(theta - u * Math.PI * 2 * freq) * R;
        wavePts.push(`${wx.toFixed(1)},${wy.toFixed(1)}`);
      }
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="30" textAnchor="middle" fill="#fde68a" fontSize="17" fontWeight="700">
            θ = {Math.round((theta * 180) / Math.PI)}° · sin(θ) = {Math.sin(theta).toFixed(2)} · cos(θ) = {Math.cos(theta).toFixed(2)}
          </text>
          <circle cx={cx} cy={cy} r={R} fill="none" stroke="#475569" strokeWidth="2.5" />
          <line x1={cx} y1={cy} x2={px} y2={cy} stroke="#38bdf8" strokeWidth="3" />
          <line x1={px} y1={cy} x2={px} y2={py} stroke="#f472b6" strokeWidth="3.5" />
          <line x1={cx} y1={cy} x2={px} y2={py} stroke="#fbbf24" strokeWidth="2.5" />
          <line x1={px} y1={py} x2="270" y2={py} stroke="#f472b6" strokeDasharray="4 4" opacity="0.7" />
          <circle cx={px} cy={py} r="7" fill="#fef08a" />
          <line x1="270" y1={cy} x2="585" y2={cy} stroke="#334155" strokeWidth="2" />
          <polyline points={wavePts.join(' ')} fill="none" stroke="#f472b6" strokeWidth="3.5" />
          <circle cx="270" cy={py} r="6.5" fill="#f472b6" />
        </svg>
      );
    }

    // 16. 2D LINEAR TRANSFORMATION & MATRIX GRID WARP
    if (type === 'vector-transform') {
      const t = Math.sin(phase * Math.PI);
      const a = 1 + (paramA - 1) * t;
      const b = paramB * t;
      const c = 0.25 * t;
      const d = 1.15 * t + (1 - t);
      const det = a * d - b * c;
      const mapPt = (x: number, y: number): [number, number] => [
        320 + (a * x + b * y) * 58,
        175 - (c * x + d * y) * 58,
      ];
      const [ox, oy] = mapPt(0, 0);
      const [ix, iy] = mapPt(1, 0);
      const [jx, jy] = mapPt(0, 1);
      const [kx, ky] = mapPt(1, 1);
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="28" textAnchor="middle" fill="#fde68a" fontSize="17" fontWeight="700">
            Basis Morph: î → ({a.toFixed(2)}, {c.toFixed(2)}) · ĵ → ({b.toFixed(2)}, {d.toFixed(2)}) · det(A) = {det.toFixed(2)}
          </text>
          {[-2, -1, 0, 1, 2].map((g) => {
            const [x1, y1] = mapPt(g, -2);
            const [x2, y2] = mapPt(g, 2);
            const [hx1, hy1] = mapPt(-2, g);
            const [hx2, hy2] = mapPt(2, g);
            return (
              <g key={g} stroke="#38bdf8" strokeOpacity={g === 0 ? 0.55 : 0.22}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} />
                <line x1={hx1} y1={hy1} x2={hx2} y2={hy2} />
              </g>
            );
          })}
          <polygon points={`${ox},${oy} ${ix},${iy} ${kx},${ky} ${jx},${jy}`} fill="#38bdf8" fillOpacity="0.32" stroke="#7dd3fc" strokeWidth="2.5" />
          <line x1={ox} y1={oy} x2={ix} y2={iy} stroke="#34d399" strokeWidth="4" />
          <line x1={ox} y1={oy} x2={jx} y2={jy} stroke="#fbbf24" strokeWidth="4" />
        </svg>
      );
    }

    // 17. CALCULUS SECANT → TANGENT DERIVATIVE LIMIT
    if (type === 'calculus-tangent') {
      const x0 = Math.max(-1.5, Math.min(2.2, paramA));
      const h = Math.max(0.04, (1 - phase) * 1.8);
      const f = (x: number) => 0.45 * x * x + 0.4;
      const df = (x: number) => 0.9 * x;
      const secSlope = (f(x0 + h) - f(x0)) / h;
      const toX = (x: number) => 270 + x * 75;
      const toY = (y: number) => 255 - y * 42;
      const pts: string[] = [];
      for (let i = 0; i <= 60; i++) {
        const x = -2.2 + (i / 60) * 6.0;
        pts.push(`${toX(x).toFixed(1)},${toY(f(x)).toFixed(1)}`);
      }
      return (
        <svg viewBox="0 0 640 320" className="w-full h-full">
          <text x="320" y="28" textAnchor="middle" fill="#fde68a" fontSize="17" fontWeight="700">
            h = {h.toFixed(2)} → Secant Slope = {secSlope.toFixed(2)} · True Derivative f′({x0.toFixed(1)}) = {df(x0).toFixed(2)}
          </text>
          <line x1="60" y1="255" x2="585" y2="255" stroke="#475569" strokeWidth="2" />
          <line x1="270" y1="45" x2="270" y2="285" stroke="#475569" strokeWidth="2" />
          <polyline points={pts.join(' ')} fill="none" stroke="#fbbf24" strokeWidth="3.5" />
          {/* Tangent Line (green) */}
          <line
            x1={toX(x0 - 1.5)}
            y1={toY(f(x0) - df(x0) * 1.5)}
            x2={toX(x0 + 1.5)}
            y2={toY(f(x0) + df(x0) * 1.5)}
            stroke="#34d399"
            strokeWidth="2.5"
          />
          {/* Secant Line (pink) */}
          <line
            x1={toX(x0 - 1.0)}
            y1={toY(f(x0) - secSlope * 1.0)}
            x2={toX(x0 + h + 1.0)}
            y2={toY(f(x0) + secSlope * (h + 1.0))}
            stroke="#f472b6"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          <circle cx={toX(x0)} cy={toY(f(x0))} r="6.5" fill="#34d399" />
          <circle cx={toX(x0 + h)} cy={toY(f(x0 + h))} r="6.5" fill="#f472b6" />
        </svg>
      );
    }

    // 18. CALCULUS RIEMANN SUM REFINEMENT (n = 4 → 48)
    const n = Math.max(4, Math.min(48, Math.round(4 + phase * 36)));
    const upper = Math.max(2, Math.min(4, paramB));
    const f = (x: number) => 0.35 * x * x + 0.6;
    const exact = (0.35 * Math.pow(upper, 3)) / 3 + 0.6 * upper;
    const dx = upper / n;
    let riemann = 0;
    const toX = (x: number) => 110 + (x / upper) * 420;
    const toY = (y: number) => 260 - y * 36;
    const rects = Array.from({ length: n }, (_, i) => {
      const xm = (i + 0.5) * dx;
      const y = f(xm);
      riemann += y * dx;
      return { x: toX(i * dx), w: (420 / n) - 1, y: toY(y), h: 260 - toY(y) };
    });
    const curvePts = Array.from({ length: 60 }, (_, i) => {
      const x = (i / 59) * upper;
      return `${toX(x).toFixed(1)},${toY(f(x)).toFixed(1)}`;
    }).join(' ');
    return (
      <svg viewBox="0 0 640 320" className="w-full h-full">
        <text x="320" y="28" textAnchor="middle" fill="#fde68a" fontSize="17" fontWeight="700">
          Riemann Sum (n = {n} slices): {riemann.toFixed(4)} → Exact Integral ∫ = {exact.toFixed(4)}
        </text>
        <line x1="80" y1="260" x2="560" y2="260" stroke="#64748b" strokeWidth="2" />
        {rects.map((r, idx) => (
          <rect key={idx} x={r.x} y={r.y} width={Math.max(2, r.w)} height={r.h} fill="#38bdf8" fillOpacity="0.42" stroke="#7dd3fc" strokeWidth="0.8" />
        ))}
        <polyline points={curvePts} fill="none" stroke="#fbbf24" strokeWidth="3.5" />
        <text x="320" y="294" textAnchor="middle" fill="#94a3b8" fontSize="13">
          As slice count n grows, rectangle width Δx → 0 and approximation locks onto exact area!
        </text>
      </svg>
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl overflow-hidden border border-white/12 bg-[#070d1d] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-400" />
              {concept.motion2D.title}
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">{concept.motion2D.caption}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                soundEngine.playTick();
                onInteracted();
                setPlaying((p) => !p);
              }}
              className="px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Pause Motion' : 'Play Motion'}
            </button>
            <button
              onClick={() => {
                soundEngine.playTick();
                setPhase(0);
                setPlaying(true);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-300 text-xs flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Replay
            </button>
          </div>
        </div>

        {/* High-DPI Vector Motion Stage */}
        <div className="w-full h-[330px] rounded-xl bg-slate-950/80 border border-white/8 overflow-hidden">
          {renderCanvasSVG()}
        </div>

        {/* Interactive Scrubber + Concept Parameter Sliders */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Timeline Scrubber</span>
              <span className="font-mono-math text-sky-300">{Math.round(phase * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={phase}
              onChange={(e) => {
                setPlaying(false);
                onInteracted();
                setPhase(parseFloat(e.target.value));
              }}
              className="lumina-slider w-full"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Primary Parameter</span>
              <span className="font-mono-math text-amber-300">{paramA.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={type === 'linear-slope' || type === 'quadratic-morph' ? -2.5 : type === 'number-line-hop' ? -6 : 1}
              max={type === 'base10-regroup' ? 140 : type === 'ten-frame-jump' ? 10 : type === 'shape-sort-morph' ? 8 : 6}
              step={type === 'exponential-curve' || type === 'unit-circle-sim' || type === 'vector-transform' || type === 'calculus-tangent' || type === 'linear-slope' || type === 'quadratic-morph' ? 0.1 : 1}
              value={paramA}
              onChange={(e) => {
                soundEngine.playTick();
                onInteracted();
                setParamA(parseFloat(e.target.value));
              }}
              className="lumina-slider w-full"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Secondary Parameter</span>
              <span className="font-mono-math text-emerald-300">{paramB.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={type === 'linear-slope' || type === 'quadratic-morph' || type === 'number-line-hop' ? -4 : type === 'exponential-curve' ? 0 : 1}
              max={type === 'base10-regroup' ? 100 : type === 'exponential-curve' ? 1 : type === 'clock-ruler-sim' ? 55 : 8}
              step={type === 'exponential-curve' ? 1 : type === 'unit-circle-sim' || type === 'vector-transform' || type === 'linear-slope' ? 0.25 : 1}
              value={paramB}
              onChange={(e) => {
                soundEngine.playTick();
                onInteracted();
                setParamB(parseFloat(e.target.value));
              }}
              className="lumina-slider w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
