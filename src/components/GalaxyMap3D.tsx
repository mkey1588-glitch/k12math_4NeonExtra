import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Sparkles, Lock, Star, Compass, GitBranch, ArrowRight, RotateCcw } from 'lucide-react';
import type { CognitiveStageId, ConceptNode, GameProgressState, MathDomainId } from '../types/curriculum';
import {
  ALL_CONCEPTS,
  CONCEPT_BY_ID,
  getAllAncestors,
  getAllCrossLinks,
  getAllDescendants,
  isConceptUnlocked,
} from '../data/curriculumIndex';
import { COGNITIVE_STAGES, MATH_DOMAINS, STAGE_ORDER } from '../data/stagesAndDomains';
import { getConceptAssessedStars } from '../domain/progressEngine';
import { soundEngine } from '../audio/soundEngine';
import { MathFormula } from './MathFormula';

interface GalaxyMap3DProps {
  progress: GameProgressState;
  stageFilter: CognitiveStageId | 'all';
  domainFilter: MathDomainId | 'all';
  searchQuery: string;
  onSelectConcept: (concept: ConceptNode) => void;
}

/** Map normalized concept position into a dramatic ascending 3D spiral archipelago of K-12 star islands */
function conceptTo3D(c: ConceptNode): THREE.Vector3 {
  const x = (c.mapPos.x - 0.52) * 34;
  const y = (0.45 - c.mapPos.y) * 14 + (c.gradeNumeric - 6) * 0.45;
  const z = (c.mapPos.z * 0.48) + Math.sin(c.mapPos.x * 7) * 2.2;
  return new THREE.Vector3(x, y, z);
}

export const GalaxyMap3D: React.FC<GalaxyMap3DProps> = ({
  progress,
  stageFilter,
  domainFilter,
  searchQuery,
  onSelectConcept,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string>('k-counting-subitizing');
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const visibleConcepts = ALL_CONCEPTS.filter((c) => {
    if (stageFilter !== 'all' && c.stage !== stageFilter) return false;
    if (domainFilter !== 'all' && c.domain !== domainFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        c.title.toLowerCase().includes(q) ||
        c.shortTitle.toLowerCase().includes(q) ||
        c.grade.toLowerCase() === q ||
        c.tagline.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const visibleIdsRef = useRef<Set<string>>(new Set());
  visibleIdsRef.current = new Set(visibleConcepts.map((c) => c.id));

  const focusedConcept = CONCEPT_BY_ID[hoveredId ?? focusedId] ?? ALL_CONCEPTS[0];

  // Camera focus preset per cognitive stage
  const flyToStage = (stage: CognitiveStageId | 'all') => {
    soundEngine.playTick();
    if (!cameraRef.current || !controlsRef.current) return;
    const targets: Record<CognitiveStageId | 'all', { pos: [number, number, number]; target: [number, number, number] }> = {
      all: { pos: [0, 12, 27], target: [0, 0, 0] },
      sprout: { pos: [-16, 7, 11], target: [-11, -1, -6] },
      harbor: { pos: [-2, 8, 14], target: [-1, 0, -2] },
      spire: { pos: [9, 8, 17], target: [7, 0, 2] },
      observatory: { pos: [20, 10, 19], target: [14, 1, 7] },
    };
    const t = targets[stage];
    cameraRef.current.position.set(...t.pos);
    controlsRef.current.target.set(...t.target);
    controlsRef.current.update();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x060a16, 0.014);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 200);
    camera.position.set(0, 11.5, 26.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxDistance = 48;
    controls.minDistance = 8;
    controls.maxPolarAngle = Math.PI * 0.72;
    controlsRef.current = controls;

    // Cinematic lighting
    scene.add(new THREE.AmbientLight(0x94a3b8, 0.7));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
    keyLight.position.set(16, 26, 18);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x38bdf8, 2.2, 60);
    rimLight.position.set(-16, 8, -10);
    scene.add(rimLight);
    const warmLight = new THREE.PointLight(0xfbbf24, 1.8, 60);
    warmLight.position.set(18, 6, 12);
    scene.add(warmLight);

    // Deep cosmic starfield dust
    const starCount = 1100;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xfef08a),
      new THREE.Color(0x7dd3fc),
      new THREE.Color(0xc4b5fd),
      new THREE.Color(0x6ee7b7),
      new THREE.Color(0xffffff),
    ];
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 110;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 60;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
      const col = palette[i % palette.length];
      starColors[i * 3] = col.r;
      starColors[i * 3 + 1] = col.g;
      starColors[i * 3 + 2] = col.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // Subtle astrolabe celestial rings framing the galaxy
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
    });
    const astrolabeRing = new THREE.Mesh(new THREE.RingGeometry(19.5, 19.75, 96), ringMat1);
    astrolabeRing.rotation.x = Math.PI / 2.15;
    astrolabeRing.position.y = -5.5;
    scene.add(astrolabeRing);

    const astrolabeRing2 = new THREE.Mesh(
      new THREE.RingGeometry(12.2, 12.35, 96),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.08, side: THREE.DoubleSide })
    );
    astrolabeRing2.rotation.x = Math.PI / 2.15;
    astrolabeRing2.position.y = -5.5;
    scene.add(astrolabeRing2);

    // Build all 39 Concept Star-Islands
    const nodePositions = new Map<string, THREE.Vector3>();
    const nodeMeshes: THREE.Mesh[] = [];
    const nodeGroups = new Map<string, { group: THREE.Group; core: THREE.Mesh; halo: THREE.Mesh; baseScale: number }>();

    ALL_CONCEPTS.forEach((concept) => {
      const pos = conceptTo3D(concept);
      nodePositions.set(concept.id, pos);

      const group = new THREE.Group();
      group.position.copy(pos);

      const domainColor = new THREE.Color(MATH_DOMAINS[concept.domain].colorHex);
      const stageColor = new THREE.Color(COGNITIVE_STAGES[concept.stage].accentHex);
      const unlocked = isConceptUnlocked(concept.id, progress);
      const stars = getConceptAssessedStars(progress, concept.id);

      // Floating crystal island core
      const geo =
        concept.stage === 'sprout'
          ? new THREE.OctahedronGeometry(0.68, 1)
          : concept.stage === 'harbor'
            ? new THREE.DodecahedronGeometry(0.68, 0)
            : concept.stage === 'spire'
              ? new THREE.IcosahedronGeometry(0.7, 0)
              : new THREE.OctahedronGeometry(0.76, 0);

      const mat = new THREE.MeshStandardMaterial({
        color: unlocked ? domainColor : 0x334155,
        emissive: unlocked ? domainColor : 0x0f172a,
        emissiveIntensity: stars >= 3 ? 0.95 : stars >= 1 ? 0.65 : unlocked ? 0.35 : 0.08,
        roughness: 0.22,
        metalness: 0.35,
      });

      const core = new THREE.Mesh(geo, mat);
      core.userData = { conceptId: concept.id };
      group.add(core);
      nodeMeshes.push(core);

      // Orbital halo ring around each star island
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, stars >= 1 ? 0.045 : 0.025, 10, 36),
        new THREE.MeshBasicMaterial({
          color: stars >= 3 ? 0xfbbf24 : stageColor,
          transparent: true,
          opacity: unlocked ? (stars >= 1 ? 0.85 : 0.38) : 0.12,
        })
      );
      halo.rotation.x = Math.PI / 2.2;
      group.add(halo);

      // Tiny orbiting mastery moons for earned stars (1..3)
      for (let s = 0; s < stars; s++) {
        const moon = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        const angle = (s / 3) * Math.PI * 2;
        moon.position.set(Math.cos(angle) * 1.15, 0.25, Math.sin(angle) * 1.15);
        group.add(moon);
      }

      scene.add(group);
      nodeGroups.set(concept.id, { group, core, halo, baseScale: 1 });
    });

    // Build luminous Prerequisite Streams & Cross-Domain Golden Arcs
    const edgeObjects: { line: THREE.Line; from: string; to: string; kind: 'prereq' | 'cross' }[] = [];

    ALL_CONCEPTS.forEach((concept) => {
      const toPos = nodePositions.get(concept.id)!;

      concept.prerequisites.forEach((preId) => {
        const fromPos = nodePositions.get(preId);
        if (!fromPos) return;
        const mid = fromPos.clone().lerp(toPos, 0.5);
        mid.y += 1.25;
        const curve = new THREE.QuadraticBezierCurve3(fromPos, mid, toPos);
        const points = curve.getPoints(24);
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        const mat = new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.26,
        });
        const line = new THREE.Line(geo, mat);
        scene.add(line);
        edgeObjects.push({ line, from: preId, to: concept.id, kind: 'prereq' });
      });

      concept.crossLinks.forEach((cl) => {
        const targetPos = nodePositions.get(cl.targetId);
        if (!targetPos) return;
        const mid = toPos.clone().lerp(targetPos, 0.5);
        mid.y += 3.1;
        const curve = new THREE.QuadraticBezierCurve3(toPos, mid, targetPos);
        const points = curve.getPoints(28);
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        const mat = new THREE.LineBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.14,
        });
        const line = new THREE.Line(geo, mat);
        scene.add(line);
        edgeObjects.push({ line, from: concept.id, to: cl.targetId, kind: 'cross' });
      });
    });

    // Raycasting for smooth hover & click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-99, -99);
    let activeHover: string | null = null;
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodeMeshes, false);
      const hitId = hits.length > 0 ? (hits[0].object.userData.conceptId as string) : null;
      if (hitId !== activeHover) {
        activeHover = hitId;
        setHoveredId(hitId);
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
        if (hitId) {
          setFocusedId(hitId);
          soundEngine.playPop(CONCEPT_BY_ID[hitId]?.gradeNumeric ?? 0);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Was an orbit drag
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodeMeshes, false);
      if (hits.length > 0) {
        const id = hits[0].object.userData.conceptId as string;
        const concept = CONCEPT_BY_ID[id];
        if (concept) {
          setFocusedId(id);
          if (isConceptUnlocked(id, progress)) {
            soundEngine.playPortalOpen();
            onSelectConcept(concept);
          } else {
            soundEngine.playGentleNudge();
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop
    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      starField.rotation.y = t * 0.012;
      astrolabeRing.rotation.z = t * 0.03;
      astrolabeRing2.rotation.z = -t * 0.04;

      const highlightTarget = activeHover;
      const ancestors = highlightTarget ? getAllAncestors(highlightTarget) : null;
      const descendants = highlightTarget ? getAllDescendants(highlightTarget) : null;

      nodeGroups.forEach((entry, id) => {
        const isVisible = visibleIdsRef.current.has(id);
        const isHot = id === highlightTarget;
        const isConnected = Boolean(ancestors?.has(id) || descendants?.has(id));

        entry.core.rotation.y = t * 0.6 + (CONCEPT_BY_ID[id]?.gradeNumeric ?? 0) * 0.4;
        entry.core.rotation.x = Math.sin(t * 0.45 + entry.group.position.x) * 0.2;
        entry.halo.rotation.z = t * (isHot ? 1.8 : 0.45);
        entry.group.position.y =
          nodePositions.get(id)!.y + Math.sin(t * 1.4 + entry.group.position.x * 0.35) * 0.16;

        const targetScale = !isVisible ? 0.35 : isHot ? 1.48 : isConnected ? 1.18 : 1.0;
        entry.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);

        const coreMat = entry.core.material as THREE.MeshStandardMaterial;
        coreMat.opacity = isVisible ? 1 : 0.18;
        coreMat.transparent = !isVisible;
      });

      edgeObjects.forEach((eObj) => {
        const mat = eObj.line.material as THREE.LineBasicMaterial;
        if (highlightTarget) {
          const touches =
            eObj.from === highlightTarget ||
            eObj.to === highlightTarget ||
            (ancestors?.has(eObj.from) && (ancestors.has(eObj.to) || eObj.to === highlightTarget)) ||
            (descendants?.has(eObj.to) && (descendants.has(eObj.from) || eObj.from === highlightTarget));
          mat.opacity = touches ? 0.92 : 0.05;
        } else {
          const bothVis = visibleIdsRef.current.has(eObj.from) && visibleIdsRef.current.has(eObj.to);
          mat.opacity = bothVis ? (eObj.kind === 'prereq' ? 0.3 : 0.16) : 0.04;
        }
      });

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
    };
  }, [progress.explorerMode, progress.concepts]);

  const focusedStage = COGNITIVE_STAGES[focusedConcept.stage];
  const focusedDomain = MATH_DOMAINS[focusedConcept.domain];
  const focusedStars = getConceptAssessedStars(progress, focusedConcept.id);
  const focusedUnlocked = isConceptUnlocked(focusedConcept.id, progress);
  const focusedAncestors = getAllAncestors(focusedConcept.id);
  const focusedDescendants = getAllDescendants(focusedConcept.id);
  const focusedCross = getAllCrossLinks(focusedConcept.id);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_368px] gap-4 items-stretch">
      {/* Live 3D Three.js Star-Island Galaxy Canvas */}
      <div className="relative w-full h-[520px] lg:h-[calc(100vh-176px)] lg:min-h-[540px] rounded-3xl overflow-hidden border border-white/10 glass-panel">
        <div ref={mountRef} className="w-full h-full" />

        {/* Top-Left Cognitive Era Quick Camera Warps */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-center gap-2 z-10 pointer-events-auto">
          <button
            onClick={() => flyToStage('all')}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900/85 hover:bg-slate-800 border border-white/15 text-slate-200 flex items-center gap-1.5 backdrop-blur-md transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
            Full K–12 Galaxy
          </button>
          {STAGE_ORDER.map((sId) => {
            const st = COGNITIVE_STAGES[sId];
            return (
              <button
                key={sId}
                onClick={() => flyToStage(sId)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900/80 hover:bg-slate-800/95 border border-white/12 text-slate-200 flex items-center gap-1.5 backdrop-blur-md transition cursor-pointer"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: st.accentHex, boxShadow: `0 0 8px ${st.accentHex}` }}
                />
                <span>{st.grades}</span>
                <span className="hidden xl:inline text-slate-400">· {st.name}</span>
              </button>
            );
          })}
        </div>

        {/* Bottom-Left Controls Hint & Legend */}
        <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10 glass-card rounded-2xl px-4 py-2.5 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Drag to orbit 3D · Scroll to zoom · Click any star to enter</span>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1">
              <span className="w-3 h-0.5 bg-sky-400 inline-block" /> Prerequisite Flow
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-0.5 bg-amber-400 inline-block" /> Cross-Domain Bridge
            </span>
          </div>
        </div>
      </div>

      {/* Right-Side Live Star Inspector Panel (stacks cleanly below on mobile/tablet!) */}
      <div className="glass-panel rounded-3xl p-5 border border-white/15 flex flex-col justify-between gap-3.5 lg:h-[calc(100vh-176px)] lg:min-h-[540px] overflow-y-auto">
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${focusedStage.badgeBg}`}>
              Grade {focusedConcept.grade} · {focusedStage.name}
            </span>
            <span
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-white/10"
              style={{ color: focusedDomain.colorHex, backgroundColor: `${focusedDomain.colorHex}18` }}
            >
              {focusedDomain.shortName}
            </span>
          </div>

          <div>
            <h3 className="text-xl font-bold text-white leading-snug">{focusedConcept.title}</h3>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{focusedConcept.tagline}</p>
          </div>

          {/* Spotlight Formula */}
          <div className="rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-center text-amber-200 overflow-x-auto">
            <MathFormula math={focusedConcept.formulaSpotlight} />
          </div>

          {/* Mastery Stars + Piaget Stage */}
          <div className="flex items-center justify-between text-xs bg-white/5 rounded-xl px-3 py-2">
            <div className="flex items-center gap-1">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-4 h-4 ${
                    s <= focusedStars ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                  }`}
                />
              ))}
              <span className="ml-1.5 text-slate-300 font-medium">{focusedStars}/3 Mastery</span>
            </div>
            <span className="text-slate-400">{focusedStage.ageRange}</span>
          </div>

          {/* Logical Dependency Summary */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-1.5 text-sky-300 font-semibold">
              <GitBranch className="w-3.5 h-3.5" />
              <span>Logical Dependency Network</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-sky-500/10 border border-sky-400/20 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-sky-300/80">Powered By</div>
                <div className="text-lg font-bold text-white">{focusedAncestors.size}</div>
                <div className="text-[11px] text-slate-400">upstream roots</div>
              </div>
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/20 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-amber-300/80">Unlocks Ahead</div>
                <div className="text-lg font-bold text-white">{focusedDescendants.size}</div>
                <div className="text-[11px] text-slate-400">future concepts</div>
              </div>
            </div>

            {focusedConcept.prerequisites.length > 0 && (
              <div className="pt-1">
                <div className="text-[11px] text-slate-400 mb-1">Direct Prerequisites:</div>
                <div className="flex flex-wrap gap-1.5">
                  {focusedConcept.prerequisites.map((pid) => {
                    const p = CONCEPT_BY_ID[pid];
                    if (!p) return null;
                    return (
                      <button
                        key={pid}
                        onClick={() => {
                          soundEngine.playPop(p.gradeNumeric);
                          setFocusedId(pid);
                        }}
                        className="px-2 py-0.5 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-sky-400/25 text-[11px] text-sky-200 cursor-pointer transition"
                      >
                        G{p.grade}: {p.shortTitle}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {focusedCross.length > 0 && (
              <div className="rounded-xl bg-amber-400/8 border border-amber-400/20 p-2.5 text-[11px] text-amber-100/90 leading-relaxed">
                <span className="font-semibold text-amber-300">✦ Hidden Bridge → G{focusedCross[0].node.grade} {focusedCross[0].node.shortTitle}: </span>
                {focusedCross[0].relation}
              </div>
            )}
          </div>
        </div>

        {/* Primary Launch Button */}
        <button
          onClick={() => {
            if (focusedUnlocked) {
              soundEngine.playPortalOpen();
              onSelectConcept(focusedConcept);
            } else {
              soundEngine.playGentleNudge();
            }
          }}
          className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer shrink-0 ${
            focusedUnlocked
              ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-110'
              : 'bg-slate-800 text-slate-400 border border-white/10'
          }`}
        >
          {focusedUnlocked ? (
            <>
              <Sparkles className="w-4 h-4" />
              Enter Concept Studio (3D + Labs + Game)
              <ArrowRight className="w-4 h-4" />
            </>
          ) : (
            <>
              <Lock className="w-4 h-4" />
              Complete Prerequisites (or toggle Explorer Mode)
            </>
          )}
        </button>
      </div>
    </div>
  );
};
