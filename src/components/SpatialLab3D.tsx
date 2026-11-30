import React, { useEffect, useId, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw, Box, Sparkles } from 'lucide-react';
import type { ConceptNode } from '../types/curriculum';
import { buildLabScene } from './labs3d/buildLabScene';
import { soundEngine } from '../audio/soundEngine';
import { MathFormula } from './MathFormula';

interface SpatialLab3DProps {
  concept: ConceptNode;
  onInteracted: () => void;
}

export const SpatialLab3D: React.FC<SpatialLab3DProps> = ({ concept, onInteracted }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [params, setParams] = useState<Record<string, number>>(() => ({ ...concept.lab3D.preset }));
  const [resetTick, setResetTick] = useState(0);

  // Reset parameters whenever switching concept
  useEffect(() => {
    setParams({ ...concept.lab3D.preset });
  }, [concept.id]);

  const updateParam = (key: string, value: number) => {
    soundEngine.playTick();
    onInteracted();
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 430;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;

    // Warm Observatory Studio Lighting
    scene.add(new THREE.AmbientLight(0xcbd5e1, 0.72));
    const key = new THREE.DirectionalLight(0xfffbeb, 1.45);
    key.position.set(8, 14, 10);
    scene.add(key);
    const fill = new THREE.PointLight(0x38bdf8, 1.5, 40);
    fill.position.set(-9, 5, -6);
    scene.add(fill);
    const rim = new THREE.PointLight(0xfbbf24, 1.1, 40);
    rim.position.set(8, -2, -8);
    scene.add(rim);

    const labRoot = new THREE.Group();
    scene.add(labRoot);

    const handle = buildLabScene(concept.lab3D.type, labRoot, params, camera);
    controls.update();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 430;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = clock.getDelta();
      const t = clock.getElapsedTime();
      handle.update(t, dt);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    };
  }, [concept.lab3D.type, params, resetTick]);

  // Render tailored interactive sliders & live mathematical readouts for each of the 14 3D labs!
  const renderControls = () => {
    const t = concept.lab3D.type;

    if (t === 'counting-blocks') {
      const ones = Math.round(params.ones ?? 7);
      const tens = Math.round(params.tens ?? 1);
      const hundreds = Math.round(params.hundreds ?? 0);
      const total = hundreds * 100 + tens * 10 + ones;
      return (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-950/75 border border-emerald-400/25 p-3 text-center">
            <div className="text-[11px] text-slate-400">Live Base-10 Value</div>
            <div className="text-xl font-bold text-emerald-300 mt-0.5">
              <MathFormula math={`${hundreds}\\cdot 100 + ${tens}\\cdot 10 + ${ones} = ${total}`} />
            </div>
          </div>
          <SliderControl label="Ones Cubes (Green)" value={ones} min={0} max={15} step={1} onChange={(v) => updateParam('ones', v)} />
          <SliderControl label="Ten-Rods (Cyan)" value={tens} min={0} max={9} step={1} onChange={(v) => updateParam('tens', v)} />
          <SliderControl label="Hundred-Flats (Gold)" value={hundreds} min={0} max={4} step={1} onChange={(v) => updateParam('hundreds', v)} />
          {ones >= 10 && (
            <button
              onClick={() => {
                soundEngine.playSuccess(2);
                onInteracted();
                setParams((p) => ({
                  ...p,
                  ones: (p.ones ?? 10) - 10,
                  tens: Math.min(9, (p.tens ?? 0) + 1),
                }));
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition"
            >
              ✦ Trade 10 Ones → 1 Ten-Rod!
            </button>
          )}
        </div>
      );
    }

    if (t === 'fraction-sculptor') {
      const numA = Math.round(params.numA ?? 3);
      const denA = Math.round(params.denA ?? 4);
      const numB = Math.round(params.numB ?? 6);
      const denB = Math.round(params.denB ?? 8);
      const valA = numA / denA;
      const valB = numB / denB;
      const eq = Math.abs(valA - valB) < 1e-6;
      return (
        <div className="space-y-3.5">
          <div className={`rounded-xl border p-3 text-center ${eq ? 'bg-emerald-500/15 border-emerald-400/40' : 'bg-slate-950/75 border-white/10'}`}>
            <div className="text-lg font-bold text-white">
              <MathFormula math={`\\frac{${numA}}{${denA}} ${eq ? '=' : valA > valB ? '>' : '<'} \\frac{${numB}}{${denB}}`} />
            </div>
            <div className="text-[11px] text-slate-300 mt-1">
              Left: {(valA * 100).toFixed(1)}% ({valA.toFixed(2)}) · Right: {(valB * 100).toFixed(1)}% ({valB.toFixed(2)})
            </div>
            {eq && <div className="text-xs font-bold text-emerald-300 mt-1">✦ Equivalent Fractions Match!</div>}
          </div>
          <SliderControl label="Left Numerator (Cyan)" value={numA} min={0} max={denA} step={1} onChange={(v) => updateParam('numA', v)} />
          <SliderControl label="Left Denominator" value={denA} min={1} max={12} step={1} onChange={(v) => setParams((p) => ({ ...p, denA: v, numA: Math.min(p.numA ?? 1, v) }))} />
          <SliderControl label="Right Numerator (Gold)" value={numB} min={0} max={denB} step={1} onChange={(v) => updateParam('numB', v)} />
          <SliderControl label="Right Denominator" value={denB} min={1} max={12} step={1} onChange={(v) => setParams((p) => ({ ...p, denB: v, numB: Math.min(p.numB ?? 1, v) }))} />
        </div>
      );
    }

    if (t === 'array-volume') {
      const L = Math.round(params.length ?? 5);
      const W = Math.round(params.width ?? 4);
      const H = Math.round(params.height ?? 3);
      const split = Math.round(params.split ?? 0);
      return (
        <div className="space-y-3.5">
          <div className="rounded-xl bg-slate-950/75 border border-sky-400/25 p-3 text-center space-y-1">
            <MathFormula math={`V = ${L} \\times ${W} \\times ${H} = ${L * W * H}\\text{ u}^3`} />
            <div className="text-[11px] text-slate-400">
              Base Area B = {L * W} u² · Surface Area = {2 * (L * W + L * H + W * H)} u² · Base Perimeter = {2 * (L + W)} u
            </div>
          </div>
          <SliderControl label="Length (l)" value={L} min={1} max={8} step={1} onChange={(v) => updateParam('length', v)} />
          <SliderControl label="Width (w)" value={W} min={1} max={8} step={1} onChange={(v) => updateParam('width', v)} />
          <SliderControl label="Height Layers (h)" value={H} min={1} max={6} step={1} onChange={(v) => updateParam('height', v)} />
          <SliderControl label="Distributive Split Cut" value={split} min={0} max={Math.max(0, L - 1)} step={1} onChange={(v) => updateParam('split', v)} />
        </div>
      );
    }

    if (t === 'polyhedra-net') {
      const shape = Math.round(params.shape ?? 0);
      const fold = params.fold ?? 0.65;
      return (
        <div className="space-y-3.5">
          <div className="grid grid-cols-3 gap-1.5">
            {['Cube Net', 'Pyramid Net', 'Cone/Sph/Cyl'].map((lbl, idx) => (
              <button
                key={lbl}
                onClick={() => updateParam('shape', idx)}
                className={`py-2 px-2 rounded-xl text-xs font-semibold border cursor-pointer transition ${
                  shape === idx
                    ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                    : 'bg-slate-900/70 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          {shape < 2 ? (
            <>
              <SliderControl
                label={`Origami Fold Progress (${Math.round(fold * 100)}%)`}
                value={fold}
                min={0}
                max={1}
                step={0.02}
                onChange={(v) => updateParam('fold', v)}
              />
              <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3 text-xs text-slate-300">
                {shape === 0
                  ? 'Cube Net: 6 identical square faces → Surface Area = 6s², 12 edges, 8 vertices.'
                  : 'Square Pyramid Net: 1 square base + 4 congruent triangular faces → SA = s² + 2s·ℓ.'}
              </div>
            </>
          ) : (
            <div className="rounded-xl bg-slate-950/75 border border-amber-400/25 p-3 text-xs text-amber-100 space-y-1.5">
              <div className="font-bold text-amber-300">Archimedes 1 : 2 : 3 Volume Ratio</div>
              <div>Green Cone = 1/3 Cylinder · Gold Sphere = 2/3 Cylinder · Blue Cylinder = Full (h = 2r)!</div>
            </div>
          )}
        </div>
      );
    }

    if (t === 'balance-scale') {
      const leftX = Math.round(params.leftX ?? 2);
      const leftConst = Math.round(params.leftConst ?? 3);
      const rightConst = Math.round(params.rightConst ?? 11);
      const secretX = params.secretX ?? 4;
      const lhs = leftX * secretX + leftConst;
      const balanced = Math.abs(lhs - rightConst) < 0.01;
      return (
        <div className="space-y-3.5">
          <div className={`rounded-xl border p-3 text-center ${balanced ? 'bg-emerald-500/15 border-emerald-400/40' : 'bg-slate-950/75 border-white/10'}`}>
            <div className="text-base font-bold text-white">
              <MathFormula math={`${leftX}x + ${leftConst} ${balanced ? '=' : lhs > rightConst ? '>' : '<'} ${rightConst}`} />
            </div>
            <div className="text-xs text-slate-300 mt-1">
              Left Pan = {lhs} · Right Pan = {rightConst}
            </div>
            {balanced && <div className="text-xs font-bold text-emerald-300 mt-1">✦ Perfectly Balanced at x = {secretX}!</div>}
          </div>
          <SliderControl label="Test Value of Mystery Crate (x)" value={secretX} min={0} max={10} step={0.5} onChange={(v) => updateParam('secretX', v)} />
          <SliderControl label="Mystery Crates on Left" value={leftX} min={1} max={4} step={1} onChange={(v) => updateParam('leftX', v)} />
          <SliderControl label="Unit Blocks on Left" value={leftConst} min={0} max={10} step={1} onChange={(v) => updateParam('leftConst', v)} />
          <SliderControl label="Unit Blocks on Right" value={rightConst} min={1} max={20} step={1} onChange={(v) => updateParam('rightConst', v)} />
        </div>
      );
    }

    if (t === 'coord-landscape') {
      const mode = Math.round(params.mode ?? 0);
      const m = params.m ?? 1.5;
      const b = params.b ?? 0.5;
      const a = params.a ?? (mode === 1 ? -0.45 : 1.45);
      return (
        <div className="space-y-3.5">
          <div className="grid grid-cols-3 gap-1.5">
            {['Linear', 'Parabola', 'Exponential'].map((lbl, idx) => (
              <button
                key={lbl}
                onClick={() => updateParam('mode', idx)}
                className={`py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  mode === idx
                    ? 'bg-sky-400/20 border-sky-400 text-sky-200'
                    : 'bg-slate-900/70 border-white/10 text-slate-400'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3 text-center text-amber-200">
            <MathFormula
              math={
                mode === 0
                  ? `y = ${m.toFixed(1)}x ${b >= 0 ? '+' : ''} ${b.toFixed(1)}`
                  : mode === 1
                    ? `y = ${a.toFixed(2)}(x - ${m.toFixed(1)})^2 + ${(b + 2.5).toFixed(1)}`
                    : `y = ${b.toFixed(1)} \\cdot (${Math.max(0.35, a).toFixed(2)})^x`
              }
            />
          </div>
          {mode === 0 && (
            <>
              <SliderControl label="Slope (m)" value={m} min={-3} max={3} step={0.25} onChange={(v) => updateParam('m', v)} />
              <SliderControl label="Y-Intercept (b)" value={b} min={-3} max={3} step={0.5} onChange={(v) => updateParam('b', v)} />
            </>
          )}
          {mode === 1 && (
            <>
              <SliderControl label="Curvature (a)" value={a} min={-1.5} max={1.5} step={0.1} onChange={(v) => updateParam('a', v)} />
              <SliderControl label="Vertex Shift (h)" value={m} min={-2.5} max={2.5} step={0.25} onChange={(v) => updateParam('m', v)} />
              <SliderControl label="Peak Height Offset" value={b} min={-2} max={2.5} step={0.25} onChange={(v) => updateParam('b', v)} />
            </>
          )}
          {mode === 2 && (
            <>
              <SliderControl label="Growth / Decay Base (b)" value={Math.max(0.4, a)} min={0.4} max={2.2} step={0.05} onChange={(v) => updateParam('a', v)} />
              <SliderControl label="Initial Value (A₀)" value={Math.max(0.5, b)} min={0.5} max={2.5} step={0.25} onChange={(v) => updateParam('b', v)} />
            </>
          )}
        </div>
      );
    }

    if (t === 'pythagoras-transform') {
      const mode = Math.round(params.mode ?? 0);
      const a = params.a ?? 3;
      const b = params.b ?? 4;
      const c = Math.hypot(a, b);
      const angle = params.angle ?? 90;
      return (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5">
            {['Pythagoras a²+b²=c²', 'Angles & Mirrors'].map((lbl, idx) => (
              <button
                key={lbl}
                onClick={() => updateParam('mode', idx)}
                className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  mode === idx ? 'bg-amber-400/20 border-amber-400 text-amber-200' : 'bg-slate-900/70 border-white/10 text-slate-400'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          {mode === 0 ? (
            <>
              <div className="rounded-xl bg-slate-950/75 border border-amber-400/25 p-3 text-center text-amber-200">
                <MathFormula math={`${a.toFixed(1)}^2 + ${b.toFixed(1)}^2 = ${(a * a + b * b).toFixed(1)} \\implies c = ${c.toFixed(2)}`} />
              </div>
              <SliderControl label="Base Leg a (Cyan Square)" value={a} min={1.5} max={5} step={0.5} onChange={(v) => updateParam('a', v)} />
              <SliderControl label="Vertical Leg b (Green Square)" value={b} min={1.5} max={5} step={0.5} onChange={(v) => updateParam('b', v)} />
            </>
          ) : (
            <>
              <div className="rounded-xl bg-slate-950/75 border border-violet-400/25 p-3 text-center text-violet-200">
                <div className="font-bold text-base">
                  {angle}° — {angle < 90 ? 'Acute' : angle === 90 ? 'Right Angle' : angle < 180 ? 'Obtuse' : angle === 180 ? 'Straight' : 'Reflex'}
                </div>
              </div>
              <SliderControl label="Rotation Angle (degrees)" value={angle} min={15} max={345} step={15} onChange={(v) => updateParam('angle', v)} />
            </>
          )}
        </div>
      );
    }

    if (t === 'unit-circle-wave') {
      const amp = params.amp ?? 1.2;
      const freq = params.freq ?? 1.2;
      const deg = params.angleDeg ?? 45;
      const rad = (deg * Math.PI) / 180;
      return (
        <div className="space-y-3.5">
          <div className="rounded-xl bg-slate-950/75 border border-pink-400/25 p-3 text-center text-sm space-y-1">
            <MathFormula math={`y = ${amp.toFixed(1)}\\sin(${freq.toFixed(1)}\\theta)`} />
            <div className="text-[11px] text-slate-300">
              θ = {deg}° ({(deg / 180).toFixed(2)}π rad) · sin = {Math.sin(rad).toFixed(2)} · cos = {Math.cos(rad).toFixed(2)}
            </div>
          </div>
          <SliderControl label="Amplitude (A)" value={amp} min={0.5} max={1.7} step={0.1} onChange={(v) => updateParam('amp', v)} />
          <SliderControl label="Frequency (B)" value={freq} min={0.5} max={2.5} step={0.25} onChange={(v) => updateParam('freq', v)} />
          <SliderControl label="Phase Angle (θ°)" value={deg} min={0} max={360} step={15} onChange={(v) => updateParam('angleDeg', v)} />
        </div>
      );
    }

    if (t === 'vector-matrix') {
      const a = params.a ?? 1.3;
      const b = params.b ?? 0.4;
      const c = params.c ?? 0;
      const d = params.d ?? 1;
      const det = a * d - b * c;
      return (
        <div className="space-y-3">
          <div className="rounded-xl bg-slate-950/75 border border-sky-400/25 p-3 text-center space-y-1">
            <MathFormula math={`A = \\begin{bmatrix}${a.toFixed(1)} & ${b.toFixed(1)}\\\\ ${c.toFixed(1)} & ${d.toFixed(1)}\\end{bmatrix},\\; \\det(A) = ${det.toFixed(2)}`} />
            <div className="text-[11px] text-slate-400">
              {Math.abs(det) < 0.05
                ? '⚠ Singular! Space collapsed flat (non-invertible)!'
                : det < 0
                  ? 'Mirror-flipped orientation (det < 0)!'
                  : `Area scaled cleanly by ${det.toFixed(2)}×`}
            </div>
          </div>
          <SliderControl label="a (î x-stretch)" value={a} min={-2} max={2} step={0.1} onChange={(v) => updateParam('a', v)} />
          <SliderControl label="b (ĵ x-shear)" value={b} min={-2} max={2} step={0.1} onChange={(v) => updateParam('b', v)} />
          <SliderControl label="c (î y-shear)" value={c} min={-2} max={2} step={0.1} onChange={(v) => updateParam('c', v)} />
          <SliderControl label="d (ĵ y-stretch)" value={d} min={-2} max={2} step={0.1} onChange={(v) => updateParam('d', v)} />
        </div>
      );
    }

    if (t === 'probability-galton') {
      const rows = Math.round(params.rows ?? 6);
      const bias = params.bias ?? 0.5;
      const mu = rows * bias;
      const sigma = Math.sqrt(rows * bias * (1 - bias));
      return (
        <div className="space-y-3.5">
          <div className="rounded-xl bg-slate-950/75 border border-pink-400/25 p-3 text-center">
            <MathFormula math={`\\mu = np = ${mu.toFixed(2)},\\quad \\sigma = \\sqrt{np(1-p)} = ${sigma.toFixed(2)}`} />
          </div>
          <SliderControl label="Galton Peg Rows (n)" value={rows} min={4} max={8} step={1} onChange={(v) => updateParam('rows', v)} />
          <SliderControl label={`Right-Bounce Bias p (${Math.round(bias * 100)}%)`} value={bias} min={0.2} max={0.8} step={0.05} onChange={(v) => updateParam('bias', v)} />
        </div>
      );
    }

    if (t === 'calculus-riemann') {
      const mode = Math.round(params.mode ?? 1);
      const xPos = params.xPos ?? 1.6;
      const hGap = params.hGap ?? 0.9;
      const slices = Math.round(params.slices ?? 14);
      const f = (x: number) => 0.25 * x * x + 0.45;
      const exactIntegral = (0.25 * 27) / 3 + 0.45 * 3; // ∫_0^3 (0.25x^2 + 0.45) dx = 2.25 + 1.35 = 3.60
      let riemann = 0;
      const dx = 3 / slices;
      for (let i = 0; i < slices; i++) riemann += f((i + 0.5) * dx) * dx;
      return (
        <div className="space-y-3.5">
          <div className="grid grid-cols-3 gap-1.5">
            {['Tangent f′', 'Riemann ∫', '3D Lathe'].map((lbl, idx) => (
              <button
                key={lbl}
                onClick={() => updateParam('mode', idx)}
                className={`py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  mode === idx ? 'bg-amber-400/20 border-amber-400 text-amber-200' : 'bg-slate-900/70 border-white/10 text-slate-400'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          {mode === 0 ? (
            <>
              <div className="rounded-xl bg-slate-950/75 border border-emerald-400/25 p-3 text-center text-xs space-y-1">
                <div className="text-emerald-300 font-bold">True Tangent Slope f′({xPos.toFixed(1)}) = {(0.5 * xPos).toFixed(2)}</div>
                <div className="text-pink-300">Secant Slope (h = {hGap.toFixed(2)}) = {((f(xPos + hGap) - f(xPos)) / hGap).toFixed(2)}</div>
              </div>
              <SliderControl label="Scrub Position (x)" value={xPos} min={-2} max={2.5} step={0.1} onChange={(v) => updateParam('xPos', v)} />
              <SliderControl label="Shrink Secant Gap (h → 0)" value={hGap} min={0.05} max={1.8} step={0.05} onChange={(v) => updateParam('hGap', v)} />
            </>
          ) : (
            <>
              <div className="rounded-xl bg-slate-950/75 border border-sky-400/25 p-3 text-center text-xs space-y-1">
                <div className="text-sky-300 font-bold">Riemann ({slices} slices) = {riemann.toFixed(4)}</div>
                <div className="text-amber-300">Exact FTC Integral = {exactIntegral.toFixed(4)}</div>
              </div>
              <SliderControl label="Number of Slices (n → ∞)" value={slices} min={4} max={36} step={1} onChange={(v) => updateParam('slices', v)} />
            </>
          )}
        </div>
      );
    }

    if (t === 'number-line-jump') {
      const min = Math.round(params.min ?? -6);
      const max = Math.round(params.max ?? 10);
      const start = Math.round(params.start ?? 2);
      const delta = Math.round(params.delta ?? 5);
      return (
        <div className="space-y-3.5">
          <div className="rounded-xl bg-slate-950/75 border border-emerald-400/25 p-3 text-center text-lg font-bold text-white">
            <MathFormula math={`${start} ${delta >= 0 ? '+' : '-'} ${Math.abs(delta)} = ${start + delta}`} />
          </div>
          <SliderControl label="Start Island" value={start} min={min} max={max} step={1} onChange={(v) => updateParam('start', v)} />
          <SliderControl label="Jump (+Right / −Left)" value={delta} min={-8} max={8} step={1} onChange={(v) => updateParam('delta', v)} />
        </div>
      );
    }

    if (t === 'clock-measure') {
      const hours = Math.round(params.hours ?? 3);
      const minutes = Math.round(params.minutes ?? 30);
      const barA = Math.round(params.barA ?? 7);
      const barB = Math.round(params.barB ?? 4);
      return (
        <div className="space-y-3">
          <div className="rounded-xl bg-slate-950/75 border border-amber-400/25 p-3 text-center">
            <div className="text-xl font-bold text-amber-200 font-mono-math">
              {hours}:{minutes.toString().padStart(2, '0')}
            </div>
            <div className="text-[11px] text-slate-400">
              Green Bar ({barA}) vs. Orange Bar ({barB}) · Difference = {Math.abs(barA - barB)} units
            </div>
          </div>
          <SliderControl label="Hour Hand" value={hours} min={1} max={12} step={1} onChange={(v) => updateParam('hours', v)} />
          <SliderControl label="Minute Hand" value={minutes} min={0} max={55} step={5} onChange={(v) => updateParam('minutes', v)} />
          <SliderControl label="Green Bar Length" value={barA} min={1} max={10} step={1} onChange={(v) => updateParam('barA', v)} />
          <SliderControl label="Orange Bar Length" value={barB} min={1} max={10} step={1} onChange={(v) => updateParam('barB', v)} />
        </div>
      );
    }

    // conic-section
    const tiltDeg = Math.round(params.tiltDeg ?? 25);
    const height = params.height ?? 1.0;
    const conicType =
      tiltDeg <= 2
        ? 'Circle (e = 0)'
        : tiltDeg < 43
          ? 'Ellipse (0 < e < 1)'
          : tiltDeg <= 47
            ? 'Parabola (e = 1)'
            : 'Hyperbola (e > 1)';
    return (
      <div className="space-y-3.5">
        <div className="rounded-xl bg-slate-950/75 border border-amber-400/25 p-3 text-center">
          <div className="text-xs text-slate-400">Active 3D Intersection Curve</div>
          <div className="text-lg font-bold text-amber-300 mt-0.5">{conicType}</div>
        </div>
        <SliderControl label={`Laser Plane Tilt (${tiltDeg}°)`} value={tiltDeg} min={0} max={85} step={1} onChange={(v) => updateParam('tiltDeg', v)} />
        <SliderControl label="Vertical Slice Height" value={height} min={-1.5} max={1.5} step={0.1} onChange={(v) => updateParam('height', v)} />
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
      {/* Live WebGL 3D Canvas */}
      <div className="relative rounded-2xl overflow-hidden border border-white/12 bg-[#060a14] min-h-[430px] flex flex-col">
        <div className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-xl bg-slate-950/80 border border-white/10 backdrop-blur-md flex items-center gap-2 text-xs text-slate-200">
          <Box className="w-3.5 h-3.5 text-amber-300" />
          <span className="font-semibold">{concept.lab3D.title}</span>
        </div>
        <button
          onClick={() => {
            soundEngine.playTick();
            setParams({ ...concept.lab3D.preset });
            setResetTick((k) => k + 1);
          }}
          className="absolute top-3 right-3 z-10 px-2.5 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-white/10 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer transition"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset 3D
        </button>

        <div ref={mountRef} className="w-full h-[440px] cursor-grab active:cursor-grabbing" />

        <div className="absolute bottom-3 left-3 right-3 z-10 pointer-events-none flex justify-between items-center">
          <span className="px-3 py-1 rounded-lg bg-slate-950/75 text-[11px] text-slate-400 border border-white/5">
            Drag to rotate 360° · Scroll to zoom · Right-drag to pan
          </span>
        </div>
      </div>

      {/* Tactile 3D Parameter Workbench */}
      <div className="glass-card rounded-2xl p-4 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-300 leading-relaxed">{concept.lab3D.prompt}</p>
          </div>
          {renderControls()}
        </div>

        <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-[11px] text-slate-400 leading-relaxed">
          <strong className="text-slate-200">Spatial Intuition Tip:</strong> Manipulate the sliders while orbiting the 3D scene to observe how algebraic numbers directly sculpt geometry!
        </div>
      </div>
    </div>
  );
};

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}

const SliderControl: React.FC<SliderControlProps> = ({ label, value, min, max, step, onChange }) => {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-slate-300 font-medium">
          {label}
        </label>
        <span className="font-mono-math text-amber-300 font-bold">
          {Number.isInteger(step) ? value : value.toFixed(2)}
        </span>
      </div>
      <input
        id={id}
        type="range"
        className="lumina-slider w-full focus-visible:outline-2 focus-visible:outline-amber-300"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
};
