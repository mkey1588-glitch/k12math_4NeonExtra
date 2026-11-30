import * as THREE from 'three';
import type { SpatialLab3DType } from '../../types/curriculum';

export interface LabSceneHandle {
  update: (t: number, dt: number) => void;
}

/** Shared subtle floor grid helper for crisp spatial anchoring */
function addFloorStage(scene: THREE.Scene, y = -2.2, size = 14) {
  const grid = new THREE.GridHelper(size, size, 0x334155, 0x1e293b);
  grid.position.y = y;
  scene.add(grid);
}

/**
 * Builds the requested Three.js 3D mathematical manipulative inside `root`
 * and returns a per-frame `update(t, dt)` callback for smooth animations.
 */
export function buildLabScene(
  type: SpatialLab3DType,
  root: THREE.Group,
  params: Record<string, number>,
  camera: THREE.PerspectiveCamera
): LabSceneHandle {
  // Default camera framing (labs can override below)
  camera.position.set(6.5, 5.2, 8.2);
  camera.lookAt(0, 0, 0);

  switch (type) {
    // -----------------------------------------------------------------------
    // 1. COUNTING & BASE-10 BLOCKS (Hundreds Flats, Ten Rods, One Cubes)
    // -----------------------------------------------------------------------
    case 'counting-blocks': {
      addFloorStage(root as unknown as THREE.Scene, -1.6, 16);
      const hundreds = Math.max(0, Math.min(5, Math.round(params.hundreds ?? 0)));
      const tens = Math.max(0, Math.min(9, Math.round(params.tens ?? 2)));
      const ones = Math.max(0, Math.min(15, Math.round(params.ones ?? 7)));

      const cubeGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
      const oneMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x059669,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      const tenMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.22,
      });
      const hunMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });

      const animatedCubes: THREE.Mesh[] = [];

      // Hundreds 10x10 flats on left
      for (let h = 0; h < hundreds; h++) {
        const flat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 0.28), hunMat);
        flat.position.set(-4.2, -0.25, -h * 0.55 + 0.6);
        // Grid lines embossed look
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(flat.geometry),
          new THREE.LineBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.65 })
        );
        flat.add(edges);
        root.add(flat);
      }

      // Ten-rods in center
      for (let i = 0; i < tens; i++) {
        const rod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.2, 0.42), tenMat);
        rod.position.set(-1.3 + (i % 5) * 0.62, 0.0, Math.floor(i / 5) * 0.65 - 0.3);
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(rod.geometry),
          new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.5 })
        );
        rod.add(edges);
        root.add(rod);
      }

      // Loose ones arranged in crisp 5-by-2 ten-frame formation on right!
      const frameBase = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.14, 1.5),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
      );
      frameBase.position.set(3.4, -1.5, 0);
      root.add(frameBase);

      for (let i = 0; i < ones; i++) {
        const col = i % 5;
        const row = Math.floor(i / 5) % 2;
        const layer = Math.floor(i / 10);
        const mesh = new THREE.Mesh(cubeGeo, oneMat);
        mesh.position.set(2.3 + col * 0.54, -1.18 + layer * 0.5, row * 0.58 - 0.29);
        mesh.userData.baseY = mesh.position.y;
        root.add(mesh);
        animatedCubes.push(mesh);
      }

      camera.position.set(0.5, 4.6, 8.8);
      camera.lookAt(0.5, -0.3, 0);

      return {
        update: (t) => {
          animatedCubes.forEach((m, idx) => {
            m.position.y = (m.userData.baseY as number) + Math.sin(t * 2.5 + idx * 0.45) * 0.04;
          });
        },
      };
    }

    // -----------------------------------------------------------------------
    // 2. FRACTION SCULPTOR 3D (Dual Glowing 3D Pie / Cake Comparator)
    // -----------------------------------------------------------------------
    case 'fraction-sculptor': {
      addFloorStage(root as unknown as THREE.Scene, -1.3, 14);
      const numA = Math.max(0, Math.round(params.numA ?? 3));
      const denA = Math.max(1, Math.min(12, Math.round(params.denA ?? 4)));
      const numB = Math.max(0, Math.round(params.numB ?? 6));
      const denB = Math.max(1, Math.min(12, Math.round(params.denB ?? 8)));

      const buildPie = (
        offsetX: number,
        num: number,
        den: number,
        activeColor: number,
        emissiveColor: number
      ) => {
        const group = new THREE.Group();
        group.position.set(offsetX, -0.3, 0);
        const radius = 1.85;
        const height = 0.72;
        const sliceAngle = (Math.PI * 2) / den;

        for (let i = 0; i < den; i++) {
          const isLit = i < num;
          const shape = new THREE.Shape();
          const a0 = i * sliceAngle + 0.03;
          const a1 = (i + 1) * sliceAngle - 0.03;
          shape.moveTo(0, 0);
          shape.absarc(0, 0, radius, a0, a1, false);
          shape.lineTo(0, 0);

          const geo = new THREE.ExtrudeGeometry(shape, {
            depth: height,
            bevelEnabled: true,
            bevelThickness: 0.04,
            bevelSize: 0.03,
            bevelSegments: 2,
          });
          geo.rotateX(-Math.PI / 2);

          const mat = new THREE.MeshStandardMaterial({
            color: isLit ? activeColor : 0x1e293b,
            emissive: isLit ? emissiveColor : 0x090d16,
            emissiveIntensity: isLit ? 0.45 : 0.05,
            roughness: 0.25,
            metalness: 0.2,
            transparent: !isLit,
            opacity: isLit ? 1 : 0.45,
          });
          const slice = new THREE.Mesh(geo, mat);
          const midA = (a0 + a1) / 2;
          const explode = isLit ? 0.14 : 0.04;
          slice.position.set(Math.cos(midA) * explode, isLit ? 0.14 : 0, -Math.sin(midA) * explode);
          group.add(slice);
        }

        // Pedestal ring
        const ped = new THREE.Mesh(
          new THREE.CylinderGeometry(2.15, 2.3, 0.22, 48),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 })
        );
        ped.position.y = -0.3;
        group.add(ped);
        root.add(group);
        return group;
      };

      const pieA = buildPie(-2.5, numA, denA, 0x38bdf8, 0x0284c7);
      const pieB = buildPie(2.5, numB, denB, 0xfbbf24, 0xd97706);

      // Golden equivalence beam if A == B
      const isEq = Math.abs(numA / denA - numB / denB) < 1e-6;
      if (isEq) {
        const bridge = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 5.0, 12),
          new THREE.MeshBasicMaterial({ color: 0x34d399 })
        );
        bridge.rotation.z = Math.PI / 2;
        bridge.position.set(0, 0.4, 0);
        root.add(bridge);
      }

      camera.position.set(0, 5.8, 7.6);
      camera.lookAt(0, -0.2, 0);

      return {
        update: (t) => {
          pieA.rotation.y = Math.sin(t * 0.45) * 0.25;
          pieB.rotation.y = -Math.sin(t * 0.45) * 0.25;
        },
      };
    }

    // -----------------------------------------------------------------------
    // 3. ARRAY & 3D VOLUME PRISM BUILDER
    // -----------------------------------------------------------------------
    case 'array-volume': {
      addFloorStage(root as unknown as THREE.Scene, -2.0, 14);
      const L = Math.max(1, Math.min(8, Math.round(params.length ?? 5)));
      const W = Math.max(1, Math.min(8, Math.round(params.width ?? 4)));
      const H = Math.max(1, Math.min(6, Math.round(params.height ?? 3)));
      const splitX = Math.max(0, Math.min(L - 1, Math.round(params.split ?? 0)));

      const spacing = 0.72;
      const boxGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
      const layerPalette = [0x34d399, 0x38bdf8, 0xa78bfa, 0xfbbf24, 0xfb923c, 0xf472b6];

      const group = new THREE.Group();
      for (let y = 0; y < H; y++) {
        const colHex = layerPalette[y % layerPalette.length];
        for (let x = 0; x < L; x++) {
          for (let z = 0; z < W; z++) {
            const isSecondSplit = splitX > 0 && x >= splitX;
            const mat = new THREE.MeshStandardMaterial({
              color: isSecondSplit ? 0xfbbf24 : colHex,
              emissive: isSecondSplit ? 0xb45309 : colHex,
              emissiveIntensity: 0.24,
              roughness: 0.25,
              metalness: 0.18,
            });
            const cube = new THREE.Mesh(boxGeo, mat);
            const gapX = isSecondSplit ? 0.55 : 0;
            cube.position.set(
              (x - (L - 1) / 2) * spacing + gapX - (splitX > 0 ? 0.27 : 0),
              -1.6 + y * spacing,
              (z - (W - 1) / 2) * spacing
            );
            group.add(cube);
          }
        }
      }
      root.add(group);
      camera.position.set(6.2, 5.2, 7.2);
      camera.lookAt(0, -0.5, 0);

      return {
        update: (t) => {
          group.rotation.y = Math.sin(t * 0.35) * 0.18;
        },
      };
    }

    // -----------------------------------------------------------------------
    // 4. POLYHEDRA 3D ORIGAMI NET FOLDER + ARCHIMEDES CURVED SOLIDS
    // -----------------------------------------------------------------------
    case 'polyhedra-net': {
      addFloorStage(root as unknown as THREE.Scene, -1.6, 14);
      const shapeMode = Math.round(params.shape ?? 0); // 0 = Cube Net, 1 = Pyramid Net, 2 = Cone/Sphere/Cylinder Trio
      const fold = Math.max(0, Math.min(1, params.fold ?? 0.65));

      if (shapeMode === 0) {
        // Folding 6-face Cube Net with genuine hinged pivots!
        const s = 1.65;
        const faceMat = (col: number) =>
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.22,
            roughness: 0.25,
            metalness: 0.15,
            side: THREE.DoubleSide,
          });
        const faceGeo = new THREE.BoxGeometry(s, 0.08, s);
        const angle = fold * (Math.PI / 2);

        const base = new THREE.Mesh(faceGeo, faceMat(0x38bdf8));
        base.position.y = -1.2;
        root.add(base);

        // Front hinge (+z)
        const frontPivot = new THREE.Group();
        frontPivot.position.set(0, 0, s / 2);
        frontPivot.rotation.x = -angle;
        const frontFace = new THREE.Mesh(faceGeo, faceMat(0x34d399));
        frontFace.position.set(0, 0, s / 2);
        frontPivot.add(frontFace);
        base.add(frontPivot);

        // Back hinge (-z) + attached Lid (top face)
        const backPivot = new THREE.Group();
        backPivot.position.set(0, 0, -s / 2);
        backPivot.rotation.x = angle;
        const backFace = new THREE.Mesh(faceGeo, faceMat(0xa78bfa));
        backFace.position.set(0, 0, -s / 2);
        backPivot.add(backFace);

        const topPivot = new THREE.Group();
        topPivot.position.set(0, 0, -s);
        topPivot.rotation.x = angle;
        const topFace = new THREE.Mesh(faceGeo, faceMat(0xfbbf24));
        topFace.position.set(0, 0, -s / 2);
        topPivot.add(topFace);
        backPivot.add(topPivot);
        base.add(backPivot);

        // Left hinge (-x)
        const leftPivot = new THREE.Group();
        leftPivot.position.set(-s / 2, 0, 0);
        leftPivot.rotation.z = -angle;
        const leftFace = new THREE.Mesh(faceGeo, faceMat(0xf472b6));
        leftFace.position.set(-s / 2, 0, 0);
        leftPivot.add(leftFace);
        base.add(leftPivot);

        // Right hinge (+x)
        const rightPivot = new THREE.Group();
        rightPivot.position.set(s / 2, 0, 0);
        rightPivot.rotation.z = angle;
        const rightFace = new THREE.Mesh(faceGeo, faceMat(0xfb923c));
        rightFace.position.set(s / 2, 0, 0);
        rightPivot.add(rightFace);
        base.add(rightPivot);

        camera.position.set(4.8, 5.4, 6.2);
        camera.lookAt(0, -0.2, 0);
        return {
          update: (t) => {
            base.rotation.y = t * 0.25;
          },
        };
      } else if (shapeMode === 1) {
        // Folding Square Pyramid Net (1 square base + 4 hinged equilateral triangles!)
        const s = 2.0;
        const triH = 2.2;
        const targetFoldAngle = Math.acos(s / (2 * triH)); // Exact dihedral supplement
        const foldAngle = fold * (Math.PI - targetFoldAngle);

        const base = new THREE.Mesh(
          new THREE.BoxGeometry(s, 0.08, s),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.25 })
        );
        base.position.y = -1.2;
        root.add(base);

        const triShape = new THREE.Shape();
        triShape.moveTo(-s / 2, 0);
        triShape.lineTo(s / 2, 0);
        triShape.lineTo(0, triH);
        triShape.closePath();
        const triGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.06, bevelEnabled: false });
        triGeo.rotateX(Math.PI / 2);

        const cols = [0x38bdf8, 0x34d399, 0xa78bfa, 0xf472b6];
        [0, 1, 2, 3].forEach((idx) => {
          const holder = new THREE.Group();
          holder.rotation.y = (idx * Math.PI) / 2;
          const hinge = new THREE.Group();
          hinge.position.set(0, 0, s / 2);
          hinge.rotation.x = -foldAngle;
          const tri = new THREE.Mesh(
            triGeo,
            new THREE.MeshStandardMaterial({
              color: cols[idx],
              emissive: cols[idx],
              emissiveIntensity: 0.25,
              side: THREE.DoubleSide,
            })
          );
          hinge.add(tri);
          holder.add(hinge);
          base.add(holder);
        });

        camera.position.set(4.8, 4.8, 5.8);
        camera.lookAt(0, -0.3, 0);
        return {
          update: (t) => {
            base.rotation.y = t * 0.3;
          },
        };
      } else {
        // Archimedes 1 : 2 : 3 Curved Solids Showcase (Cone, Sphere, Cylinder of radius r & height 2r)
        const r = 1.15;
        const h = r * 2;
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(r, h, 40),
          new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.3, roughness: 0.2 })
        );
        cone.position.set(-3.2, -0.4, 0);

        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(r, 40, 32),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.3, roughness: 0.2 })
        );
        sphere.position.set(0, -0.4, 0);

        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(r, r, h, 40),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.28,
            transparent: true,
            opacity: 0.78,
            roughness: 0.15,
          })
        );
        cyl.position.set(3.2, -0.4, 0);

        root.add(cone, sphere, cyl);
        camera.position.set(0, 3.4, 8.8);
        camera.lookAt(0, -0.4, 0);
        return {
          update: (t) => {
            cone.rotation.y = t * 0.6;
            sphere.rotation.y = t * 0.6;
            cyl.rotation.y = t * 0.6;
          },
        };
      }
    }

    // -----------------------------------------------------------------------
    // 5. ALGEBRAIC BALANCE SCALE 3D
    // -----------------------------------------------------------------------
    case 'balance-scale': {
      addFloorStage(root as unknown as THREE.Scene, -2.2, 14);
      const leftX = Math.max(0, Math.round(params.leftX ?? 2));
      const leftConst = Math.max(0, Math.round(params.leftConst ?? 3));
      const rightConst = Math.max(0, Math.round(params.rightConst ?? 11));
      const guessX = params.secretX ?? 4;

      const leftWeight = leftX * guessX + leftConst;
      const rightWeight = rightConst;
      const diff = rightWeight - leftWeight;
      const targetTilt = Math.max(-0.34, Math.min(0.34, diff * 0.045));
      const balanced = Math.abs(diff) < 0.01;

      // Brass pillar
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        metalness: 0.72,
        roughness: 0.25,
      });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 0.35, 32), brassMat);
      base.position.y = -2.0;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.0, 20), brassMat);
      pillar.position.y = -0.4;
      root.add(base, pillar);

      // Tilting beam
      const beamGroup = new THREE.Group();
      beamGroup.position.y = 1.1;
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 0.18, 0.24),
        new THREE.MeshStandardMaterial({
          color: balanced ? 0x34d399 : 0xfbbf24,
          emissive: balanced ? 0x10b981 : 0x78350f,
          emissiveIntensity: balanced ? 0.6 : 0.2,
          metalness: 0.6,
          roughness: 0.25,
        })
      );
      beamGroup.add(beam);

      const buildPan = (sideX: number, xBoxes: number, unitBalls: number) => {
        const panHolder = new THREE.Group();
        panHolder.position.set(sideX, 0, 0);

        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8), brassMat);
        chain.position.y = -0.7;
        const dish = new THREE.Mesh(
          new THREE.CylinderGeometry(1.45, 1.15, 0.16, 32),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.3 })
        );
        dish.position.y = -1.42;
        panHolder.add(chain, dish);

        // Mystery x-crates (glowing violet)
        for (let i = 0; i < xBoxes; i++) {
          const crate = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 0.7, 0.7),
            new THREE.MeshStandardMaterial({
              color: 0xa78bfa,
              emissive: 0x7c3aed,
              emissiveIntensity: 0.45,
              roughness: 0.2,
            })
          );
          crate.position.set((i - (xBoxes - 1) / 2) * 0.78, -0.98, -0.25);
          panHolder.add(crate);
        }

        // Unit weights (glowing cyan spheres/cubes)
        for (let i = 0; i < Math.min(unitBalls, 20); i++) {
          const col = i % 4;
          const row = Math.floor(i / 4);
          const wCube = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.32, 0.32),
            new THREE.MeshStandardMaterial({
              color: 0x38bdf8,
              emissive: 0x0284c7,
              emissiveIntensity: 0.35,
            })
          );
          wCube.position.set((col - 1.5) * 0.38, -1.16 + row * 0.35, 0.35);
          panHolder.add(wCube);
        }

        beamGroup.add(panHolder);
        return panHolder;
      };

      const leftPan = buildPan(-3.0, leftX, leftConst);
      const rightPan = buildPan(3.0, 0, rightConst);
      root.add(beamGroup);

      camera.position.set(0, 2.2, 8.8);
      camera.lookAt(0, -0.2, 0);

      let curAngle = 0;
      return {
        update: (t) => {
          const wobble = balanced ? Math.sin(t * 2.2) * 0.015 : Math.sin(t * 3.5) * 0.02;
          curAngle += (targetTilt + wobble - curAngle) * 0.1;
          beamGroup.rotation.z = -curAngle;
          leftPan.rotation.z = curAngle;
          rightPan.rotation.z = curAngle;
        },
      };
    }

    // -----------------------------------------------------------------------
    // 6. 3D COORDINATE LANDSCAPE (Linear, Parabolic Projectile, Exponential)
    // -----------------------------------------------------------------------
    case 'coord-landscape': {
      addFloorStage(root as unknown as THREE.Scene, -2.4, 14);
      const mode = Math.round(params.mode ?? 0); // 0=Linear, 1=Quadratic Projectile, 2=Exponential
      const m = params.m ?? 1.5;
      const b = params.b ?? 0.5;
      const a = params.a ?? (mode === 1 ? -0.45 : 1.45);

      // Glowing X and Y axes
      const axisMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
      const xAxis = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 11, 8), axisMat);
      xAxis.rotation.z = Math.PI / 2;
      const yAxis = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 8.5, 8), axisMat);
      root.add(xAxis, yAxis);

      const evalY = (x: number) => {
        if (mode === 0) return m * x + b;
        if (mode === 1) return a * (x - m) * (x - m) + b + 2.5;
        return Math.min(6.5, b * Math.pow(Math.max(0.35, a), x));
      };

      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 70; i++) {
        const x = -4.5 + (i / 70) * 9;
        const y = Math.max(-3.6, Math.min(4.8, evalY(x) * 0.65));
        pts.push(new THREE.Vector3(x, y, 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 64, 0.09, 12, false),
        new THREE.MeshStandardMaterial({
          color: mode === 1 ? 0xfbbf24 : mode === 2 ? 0xf472b6 : 0x38bdf8,
          emissive: mode === 1 ? 0xd97706 : mode === 2 ? 0xdb2777 : 0x0284c7,
          emissiveIntensity: 0.65,
        })
      );
      root.add(tube);

      // Stepping columns beneath curve for 3D depth feel
      for (let ix = -4; ix <= 4; ix++) {
        const yVal = Math.max(-3.5, Math.min(4.5, evalY(ix) * 0.65));
        const colH = Math.abs(yVal);
        if (colH < 0.08) continue;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, colH, 0.32),
          new THREE.MeshStandardMaterial({
            color: yVal >= 0 ? 0x34d399 : 0xf43f5e,
            transparent: true,
            opacity: 0.42,
          })
        );
        bar.position.set(ix, yVal / 2, -0.5);
        root.add(bar);
      }

      // Animated luminous traveler orb riding the curve
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 20, 20),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfef08a,
          emissiveIntensity: 1.2,
        })
      );
      root.add(orb);

      camera.position.set(2.5, 3.2, 9.6);
      camera.lookAt(0, 0.4, 0);

      return {
        update: (t) => {
          const u = (t * 0.22) % 1;
          const pos = curve.getPointAt(u);
          orb.position.copy(pos);
        },
      };
    }

    // -----------------------------------------------------------------------
    // 7. PYTHAGOREAN 3D LIQUID SQUARES & RIGID TRANSFORMS
    // -----------------------------------------------------------------------
    case 'pythagoras-transform': {
      addFloorStage(root as unknown as THREE.Scene, -2.5, 16);
      const mode = Math.round(params.mode ?? 0);
      const a = Math.max(1.5, Math.min(5, params.a ?? 3));
      const b = Math.max(1.5, Math.min(5, params.b ?? 4));
      const angleDeg = params.angle ?? 90;

      if (mode === 0) {
        // Right triangle with 3D extruded squares a^2, b^2, c^2!
        const scale = 0.68;
        const sa = a * scale;
        const sb = b * scale;
        const sc = Math.hypot(sa, sb);

        const group = new THREE.Group();
        group.position.set(-sa * 0.35, -sb * 0.35, 0);

        // Central right triangle
        const triShape = new THREE.Shape();
        triShape.moveTo(0, 0);
        triShape.lineTo(sa, 0);
        triShape.lineTo(0, sb);
        triShape.closePath();
        const triMesh = new THREE.Mesh(
          new THREE.ExtrudeGeometry(triShape, { depth: 0.32, bevelEnabled: false }),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x334155, roughness: 0.3 })
        );
        group.add(triMesh);

        // Square a^2 (bottom)
        const sqA = new THREE.Mesh(
          new THREE.BoxGeometry(sa, sa, 0.34),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.4,
            transparent: true,
            opacity: 0.85,
          })
        );
        sqA.position.set(sa / 2, -sa / 2, 0.16);
        group.add(sqA);

        // Square b^2 (left)
        const sqB = new THREE.Mesh(
          new THREE.BoxGeometry(sb, sb, 0.34),
          new THREE.MeshStandardMaterial({
            color: 0x34d399,
            emissive: 0x059669,
            emissiveIntensity: 0.4,
            transparent: true,
            opacity: 0.85,
          })
        );
        sqB.position.set(-sb / 2, sb / 2, 0.16);
        group.add(sqB);

        // Square c^2 (hypotenuse tilted outward)
        const hypAngle = Math.atan2(-sb, sa);
        const sqCHolder = new THREE.Group();
        sqCHolder.position.set(0, sb, 0.16);
        sqCHolder.rotation.z = hypAngle;
        const sqC = new THREE.Mesh(
          new THREE.BoxGeometry(sc, sc, 0.36),
          new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            emissive: 0xd97706,
            emissiveIntensity: 0.45,
            transparent: true,
            opacity: 0.88,
          })
        );
        sqC.position.set(sc / 2, sc / 2, 0);
        sqCHolder.add(sqC);
        group.add(sqCHolder);

        root.add(group);
        camera.position.set(1.5, 2.5, 10.5);
        camera.lookAt(0, 0.3, 0);

        return {
          update: (t) => {
            group.rotation.y = Math.sin(t * 0.4) * 0.25;
          },
        };
      } else {
        // Angle Sweeper & Mirror Reflection 3D Stage
        const rad = (angleDeg * Math.PI) / 180;
        const mirror = new THREE.Mesh(
          new THREE.PlaneGeometry(0.12, 6),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
        );
        root.add(mirror);

        // Original crystal prism + rotated/reflected twin
        const prismGeo = new THREE.ConeGeometry(1.1, 2.2, 3);
        const orig = new THREE.Mesh(
          prismGeo,
          new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.4 })
        );
        orig.position.set(-2.0, 0, 0);
        orig.rotation.z = -0.35;

        const twin = new THREE.Mesh(
          prismGeo,
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.45 })
        );
        twin.position.set(2.0, 0, 0);
        twin.rotation.z = 0.35 - rad;

        // Angle protractor wedge
        const arcShape = new THREE.Shape();
        arcShape.moveTo(0, 0);
        arcShape.absarc(0, 0, 2.3, 0, rad, false);
        arcShape.lineTo(0, 0);
        const arcMesh = new THREE.Mesh(
          new THREE.ShapeGeometry(arcShape),
          new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
        );
        arcMesh.position.z = -1.2;

        root.add(orig, twin, arcMesh);
        camera.position.set(0, 2.8, 8.2);
        camera.lookAt(0, 0, 0);

        return {
          update: (t) => {
            orig.rotation.y = t * 0.7;
            twin.rotation.y = -t * 0.7;
          },
        };
      }
    }

    // -----------------------------------------------------------------------
    // 8. UNIT CIRCLE HELICAL 3D WAVE MACHINE
    // -----------------------------------------------------------------------
    case 'unit-circle-wave': {
      addFloorStage(root as unknown as THREE.Scene, -2.4, 16);
      const amp = params.amp ?? 1.2;
      const freq = params.freq ?? 1.2;
      const baseAngle = ((params.angleDeg ?? 45) * Math.PI) / 180;

      // Unit Circle Ring on XY plane at z = -3.2
      const zOrigin = -3.2;
      const circleRing = new THREE.Mesh(
        new THREE.TorusGeometry(amp * 1.4, 0.045, 12, 64),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
      );
      circleRing.position.z = zOrigin;
      root.add(circleRing);

      // Dynamic spinning arm & glowing dot
      const armGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, zOrigin),
        new THREE.Vector3(amp * 1.4, 0, zOrigin),
      ]);
      const armLine = new THREE.Line(armGeo, new THREE.LineBasicMaterial({ color: 0xfef08a }));
      root.add(armLine);

      const sinLegGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, zOrigin),
        new THREE.Vector3(0, 0, zOrigin),
      ]);
      const sinLeg = new THREE.Line(sinLegGeo, new THREE.LineBasicMaterial({ color: 0xf472b6 }));
      root.add(sinLeg);

      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfbbf24, emissiveIntensity: 1.2 })
      );
      root.add(dot);

      // 3D Helix + Projected Sine Wave (pink) & Cosine Wave (cyan) along Z
      const N = 120;
      const helixPts: THREE.Vector3[] = [];
      const sinPts: THREE.Vector3[] = [];
      const cosPts: THREE.Vector3[] = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const z = zOrigin + u * 7.2;
        const theta = baseAngle + u * Math.PI * 2.5 * freq;
        const cx = Math.cos(theta) * amp * 1.4;
        const sy = Math.sin(theta) * amp * 1.4;
        helixPts.push(new THREE.Vector3(cx, sy, z));
        sinPts.push(new THREE.Vector3(2.4, sy, z));
        cosPts.push(new THREE.Vector3(cx, -2.35, z));
      }

      const helixTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 96, 0.055, 8, false),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.7 })
      );
      const sinTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sinPts), 96, 0.06, 8, false),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.8 })
      );
      const cosTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cosPts), 96, 0.06, 8, false),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8 })
      );
      root.add(helixTube, sinTube, cosTube);

      camera.position.set(6.4, 3.8, 5.2);
      camera.lookAt(0.4, 0, 0);

      return {
        update: (t) => {
          const theta = baseAngle + t * 1.15 * freq;
          const x = Math.cos(theta) * amp * 1.4;
          const y = Math.sin(theta) * amp * 1.4;
          dot.position.set(x, y, zOrigin);
          armGeo.setFromPoints([new THREE.Vector3(0, 0, zOrigin), new THREE.Vector3(x, y, zOrigin)]);
          sinLegGeo.setFromPoints([new THREE.Vector3(x, 0, zOrigin), new THREE.Vector3(x, y, zOrigin)]);
        },
      };
    }

    // -----------------------------------------------------------------------
    // 9. 3D VECTOR & LINEAR TRANSFORMATION MATRIX SANDBOX
    // -----------------------------------------------------------------------
    case 'vector-matrix': {
      addFloorStage(root as unknown as THREE.Scene, -2.2, 14);
      const a = params.a ?? 1.3;
      const b = params.b ?? 0.4;
      const c = params.c ?? 0.0;
      const d = params.d ?? 1.0;
      const det = a * d - b * c;

      // Apply 2D transformation matrix inside 3D space (XZ plane + vertical extrusion!)
      const m4 = new THREE.Matrix4().set(
        a, b, 0, 0,
        c, d, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
      );

      // Reference untransformed ghost unit cube
      const ghost = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(2, 2, 2)),
        new THREE.LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.45 })
      );
      ghost.position.set(1, 1, 0);
      root.add(ghost);

      // Warped crystal prism representing transformed unit space
      const warpedGroup = new THREE.Group();
      warpedGroup.matrixAutoUpdate = false;
      warpedGroup.matrix.copy(m4);

      const cubeCol = Math.abs(det) < 0.05 ? 0x94a3b8 : det < 0 ? 0xf43f5e : 0x38bdf8;
      const solid = new THREE.Mesh(
        new THREE.BoxGeometry(2, 2, 1.4),
        new THREE.MeshStandardMaterial({
          color: cubeCol,
          emissive: cubeCol,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.55,
          roughness: 0.2,
        })
      );
      solid.position.set(1, 1, 0);
      const wire = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(2, 2, 1.4)),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
      );
      wire.position.set(1, 1, 0);
      warpedGroup.add(solid, wire);
      root.add(warpedGroup);

      // Basis vectors i-hat (emerald) and j-hat (amber)
      const iVec = new THREE.Vector3(a, c, 0).multiplyScalar(2);
      const jVec = new THREE.Vector3(b, d, 0).multiplyScalar(2);
      if (iVec.length() > 0.05) {
        root.add(new THREE.ArrowHelper(iVec.clone().normalize(), new THREE.Vector3(0, 0, 0.85), iVec.length(), 0x34d399, 0.38, 0.24));
      }
      if (jVec.length() > 0.05) {
        root.add(new THREE.ArrowHelper(jVec.clone().normalize(), new THREE.Vector3(0, 0, 0.85), jVec.length(), 0xfbbf24, 0.38, 0.24));
      }

      camera.position.set(2.8, 3.2, 8.6);
      camera.lookAt(1, 1, 0);

      return {
        update: (t) => {
          root.rotation.y = Math.sin(t * 0.35) * 0.2;
        },
      };
    }

    // -----------------------------------------------------------------------
    // 10. 3D GALTON PLINKO BOARD & NORMAL BELL CURVE
    // -----------------------------------------------------------------------
    case 'probability-galton': {
      addFloorStage(root as unknown as THREE.Scene, -2.8, 16);
      const rows = Math.max(4, Math.min(8, Math.round(params.rows ?? 6)));
      const bias = Math.max(0.2, Math.min(0.8, params.bias ?? 0.5));
      const numBins = rows + 1;

      // Brass peg triangle
      const pegMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.25 });
      const pegGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.35, 12);
      pegGeo.rotateX(Math.PI / 2);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c <= r; c++) {
          const peg = new THREE.Mesh(pegGeo, pegMat);
          peg.position.set((c - r / 2) * 0.76, 2.3 - r * 0.52, 0);
          root.add(peg);
        }
      }

      // Compute exact Binomial probabilities and render glowing 3D distribution columns!
      const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));
      const binBars: THREE.Mesh[] = [];
      const probs: number[] = [];

      for (let k = 0; k < numBins; k++) {
        const comb = fact(rows) / (fact(k) * fact(rows - k));
        const p = comb * Math.pow(bias, k) * Math.pow(1 - bias, rows - k);
        probs.push(p);
        const h = Math.max(0.12, p * 7.8);
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, h, 0.56),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.45,
            roughness: 0.25,
          })
        );
        bar.position.set((k - rows / 2) * 0.76, -2.75 + h / 2, 0);
        bar.userData.targetH = h;
        root.add(bar);
        binBars.push(bar);
      }

      // Continuous Gaussian envelope glowing curve over the 3D bins
      const curvePts: THREE.Vector3[] = [];
      const mu = rows * bias;
      const sigma = Math.sqrt(rows * bias * (1 - bias));
      for (let i = 0; i <= 50; i++) {
        const k = (i / 50) * rows;
        const g = (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * Math.pow((k - mu) / sigma, 2));
        curvePts.push(new THREE.Vector3((k - rows / 2) * 0.76, -2.75 + g * 7.8, 0.45));
      }
      const bellTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 48, 0.055, 8, false),
        new THREE.MeshBasicMaterial({ color: 0xf472b6 })
      );
      root.add(bellTube);

      // Animated cascading luminous marbles
      const marbles: { mesh: THREE.Mesh; phase: number; path: number[] }[] = [];
      const marbleGeo = new THREE.SphereGeometry(0.13, 12, 12);
      const marbleMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
      });

      for (let m = 0; m < 14; m++) {
        const mesh = new THREE.Mesh(marbleGeo, marbleMat);
        const path: number[] = [0];
        let pos = 0;
        for (let r = 0; r < rows; r++) {
          pos += Math.random() < bias ? 0.5 : -0.5;
          path.push(pos);
        }
        root.add(mesh);
        marbles.push({ mesh, phase: m / 14, path });
      }

      camera.position.set(0, 0.8, 10.2);
      camera.lookAt(0, -0.3, 0);

      return {
        update: (t) => {
          marbles.forEach((mb) => {
            const u = (t * 0.42 + mb.phase) % 1;
            const stepF = u * rows;
            const r0 = Math.min(rows - 1, Math.floor(stepF));
            const frac = stepF - r0;
            const x = (mb.path[r0] + (mb.path[r0 + 1] - mb.path[r0]) * frac) * 0.76;
            const y = 2.5 - stepF * 0.52 + Math.sin(frac * Math.PI) * 0.16;
            mb.mesh.position.set(x, y, 0.15);
          });
        },
      };
    }

    // -----------------------------------------------------------------------
    // 11. CALCULUS 3D LAB (Tangent Rollercoaster + Riemann Pillars + 360° Lathe!)
    // -----------------------------------------------------------------------
    case 'calculus-riemann': {
      addFloorStage(root as unknown as THREE.Scene, -2.0, 16);
      const mode = Math.round(params.mode ?? 1); // 0=Derivative Tangent, 1=Riemann Pillars, 2=Solid of Revolution Lathe
      const xPos = params.xPos ?? 1.6;
      const hGap = Math.max(0.05, params.hGap ?? 0.9);
      const slices = Math.max(4, Math.min(36, Math.round(params.slices ?? 14)));

      const f = (x: number) => 0.25 * x * x + 0.45;
      const df = (x: number) => 0.5 * x;

      // Draw luminous curve y = 0.25x^2 + 0.45 for x in [-3, 3.5]
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 60; i++) {
        const x = -2.5 + (i / 60) * 6.0;
        pts.push(new THREE.Vector3(x, f(x) - 1.6, 0));
      }
      const curveTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.065, 10, false),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.75 })
      );
      root.add(curveTube);

      if (mode === 0) {
        // Secant vs Tangent microscope!
        const y0 = f(xPos);
        const y1 = f(xPos + hGap);
        const slopeTan = df(xPos);
        const slopeSec = (y1 - y0) / hGap;

        const p0 = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 1 })
        );
        p0.position.set(xPos, y0 - 1.6, 0);

        const p1 = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 1 })
        );
        p1.position.set(xPos + hGap, y1 - 1.6, 0);
        root.add(p0, p1);

        // True Tangent line (green)
        const tanPts = [-2.2, 2.2].map(
          (dx) => new THREE.Vector3(xPos + dx, y0 + slopeTan * dx - 1.6, 0.08)
        );
        root.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(tanPts),
            new THREE.LineBasicMaterial({ color: 0x34d399 })
          )
        );

        // Secant line (pink)
        const secPts = [-1.8, 2.5].map(
          (dx) => new THREE.Vector3(xPos + dx, y0 + slopeSec * dx - 1.6, -0.05)
        );
        root.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(secPts),
            new THREE.LineBasicMaterial({ color: 0xf472b6 })
          )
        );
      } else if (mode === 1) {
        // 3D Riemann Sum Pillars over [0, 3]
        const aLim = 0;
        const bLim = 3.0;
        const dx = (bLim - aLim) / slices;
        for (let i = 0; i < slices; i++) {
          const xm = aLim + (i + 0.5) * dx;
          const h = f(xm);
          const pillar = new THREE.Mesh(
            new THREE.BoxGeometry(dx * 0.9, h, 0.85),
            new THREE.MeshStandardMaterial({
              color: 0x38bdf8,
              emissive: 0x0284c7,
              emissiveIntensity: 0.35,
              transparent: true,
              opacity: 0.78,
            })
          );
          pillar.position.set(xm, -1.6 + h / 2, 0);
          root.add(pillar);
        }
      } else {
        // 360° Solid of Revolution Washer/Disk Lathe around X-axis!
        const aLim = 0;
        const bLim = 3.0;
        const dx = (bLim - aLim) / slices;
        const latheGroup = new THREE.Group();
        for (let i = 0; i < slices; i++) {
          const xm = aLim + (i + 0.5) * dx;
          const r = f(xm) * 0.75;
          const disk = new THREE.Mesh(
            new THREE.CylinderGeometry(r, r, dx * 0.92, 32),
            new THREE.MeshStandardMaterial({
              color: i % 2 === 0 ? 0xa78bfa : 0x38bdf8,
              emissive: 0x4c1d95,
              emissiveIntensity: 0.35,
              transparent: true,
              opacity: 0.82,
              roughness: 0.2,
            })
          );
          disk.rotation.z = Math.PI / 2;
          disk.position.set(xm - 1.2, 0, 0);
          latheGroup.add(disk);
        }
        root.add(latheGroup);
        camera.position.set(3.2, 3.4, 7.6);
        camera.lookAt(0.2, 0, 0);
        return {
          update: (t) => {
            latheGroup.rotation.x = t * 0.65;
          },
        };
      }

      camera.position.set(1.8, 2.6, 8.6);
      camera.lookAt(0.8, 0, 0);
      return { update: () => {} };
    }

    // -----------------------------------------------------------------------
    // 12. 3D STEPPING-STONE NUMBER LINE ARCHIPELAGO
    // -----------------------------------------------------------------------
    case 'number-line-jump': {
      addFloorStage(root as unknown as THREE.Scene, -1.6, 18);
      const min = Math.round(params.min ?? -6);
      const max = Math.round(params.max ?? 10);
      const start = Math.max(min, Math.min(max, Math.round(params.start ?? 2)));
      const delta = Math.round(params.delta ?? 5);
      const end = Math.max(min, Math.min(max, start + delta));
      const mid = (min + max) / 2;
      const stepX = 11 / Math.max(4, max - min);

      const toX = (n: number) => (n - mid) * stepX;

      for (let n = min; n <= max; n++) {
        const isZero = n === 0;
        const isStart = n === start;
        const isEnd = n === end;
        const stone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.38, isZero ? 0.5 : 0.28, 20),
          new THREE.MeshStandardMaterial({
            color: isEnd ? 0xfbbf24 : isStart ? 0x34d399 : isZero ? 0xf472b6 : n < 0 ? 0x6366f1 : 0x38bdf8,
            emissive: isEnd ? 0xd97706 : isStart ? 0x059669 : 0x0f172a,
            emissiveIntensity: isEnd || isStart ? 0.6 : 0.2,
          })
        );
        stone.position.set(toX(n), -1.35, 0);
        root.add(stone);
      }

      // Parabolic glowing jump arc from start to end
      const pStart = new THREE.Vector3(toX(start), -1.0, 0);
      const pEnd = new THREE.Vector3(toX(end), -1.0, 0);
      const pMid = new THREE.Vector3((pStart.x + pEnd.x) / 2, 1.5, 0);
      const jumpCurve = new THREE.QuadraticBezierCurve3(pStart, pMid, pEnd);
      const arc = new THREE.Mesh(
        new THREE.TubeGeometry(jumpCurve, 40, 0.06, 8, false),
        new THREE.MeshBasicMaterial({ color: delta >= 0 ? 0x34d399 : 0xf472b6 })
      );
      root.add(arc);

      // Hopping glowing creature orb
      const hopper = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 20, 20),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.95 })
      );
      root.add(hopper);

      camera.position.set(0, 3.6, 9.8);
      camera.lookAt(0, -0.4, 0);

      return {
        update: (t) => {
          const u = (t * 0.45) % 1;
          hopper.position.copy(jumpCurve.getPointAt(u));
        },
      };
    }

    // -----------------------------------------------------------------------
    // 13. 3D MECHANICAL BRASS CLOCK & MEASUREMENT BARS
    // -----------------------------------------------------------------------
    case 'clock-measure': {
      addFloorStage(root as unknown as THREE.Scene, -2.3, 14);
      const hours = params.hours ?? 3;
      const minutes = params.minutes ?? 30;
      const barA = Math.max(1, Math.min(10, Math.round(params.barA ?? 7)));
      const barB = Math.max(1, Math.min(10, Math.round(params.barB ?? 4)));

      const clockGroup = new THREE.Group();
      clockGroup.position.set(-2.1, 0.2, 0);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.16, 16, 64),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.72, roughness: 0.25 })
      );
      const face = new THREE.Mesh(
        new THREE.CylinderGeometry(1.98, 1.98, 0.14, 48),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
      );
      face.rotation.x = Math.PI / 2;
      face.position.z = -0.08;
      clockGroup.add(rim, face);

      // 12 hour markers
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const tick = new THREE.Mesh(
          new THREE.BoxGeometry(i % 3 === 0 ? 0.12 : 0.06, i % 3 === 0 ? 0.34 : 0.2, 0.1),
          new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xfbbf24 : 0x94a3b8 })
        );
        tick.position.set(Math.sin(a) * 1.65, Math.cos(a) * 1.65, 0.05);
        tick.rotation.z = -a;
        clockGroup.add(tick);
      }

      // Linked Minute & Hour hands!
      const minAngle = -(minutes / 60) * Math.PI * 2;
      const hrAngle = -(((hours % 12) + minutes / 60) / 12) * Math.PI * 2;

      const minHand = new THREE.Group();
      minHand.rotation.z = minAngle;
      const minBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 1.5, 0.09),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 })
      );
      minBar.position.set(0, 0.72, 0.16);
      minHand.add(minBar);

      const hrHand = new THREE.Group();
      hrHand.rotation.z = hrAngle;
      const hrBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 1.0, 0.11),
        new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.6 })
      );
      hrBar.position.set(0, 0.48, 0.24);
      hrHand.add(hrBar);

      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      pin.position.z = 0.28;
      clockGroup.add(minHand, hrHand, pin);
      root.add(clockGroup);

      // Right side: Unit Measurement Bars comparison!
      for (let i = 0; i < barA; i++) {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.38, 0.55),
          new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.3 })
        );
        block.position.set(2.1, -2.0 + i * 0.44, 0);
        root.add(block);
      }
      for (let i = 0; i < barB; i++) {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.38, 0.55),
          new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xc2410c, emissiveIntensity: 0.3 })
        );
        block.position.set(3.1, -2.0 + i * 0.44, 0);
        root.add(block);
      }

      camera.position.set(0.4, 1.4, 8.8);
      camera.lookAt(0.2, 0, 0);
      return {
        update: (t) => {
          clockGroup.rotation.y = Math.sin(t * 0.4) * 0.18;
        },
      };
    }

    // -----------------------------------------------------------------------
    // 14. 3D DOUBLE-CONE CONIC SECTION LASER SLICER
    // -----------------------------------------------------------------------
    case 'conic-section': {
      addFloorStage(root as unknown as THREE.Scene, -2.9, 14);
      const tiltDeg = Math.max(0, Math.min(86, params.tiltDeg ?? 25));
      const height = Math.max(-1.6, Math.min(1.6, params.height ?? 1.0));
      const tiltRad = (tiltDeg * Math.PI) / 180;

      const coneMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0369a1,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        roughness: 0.15,
      });

      // Double cone with 45-degree slant (r = |y|)
      const coneH = 2.8;
      const topCone = new THREE.Mesh(new THREE.ConeGeometry(coneH, coneH, 48, 1, true), coneMat);
      topCone.rotation.x = Math.PI;
      topCone.position.y = coneH / 2;

      const botCone = new THREE.Mesh(new THREE.ConeGeometry(coneH, coneH, 48, 1, true), coneMat);
      botCone.position.y = -coneH / 2;

      const wireMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, wireframe: true, transparent: true, opacity: 0.14 });
      const topWire = new THREE.Mesh(new THREE.ConeGeometry(coneH, coneH, 24, 6, true), wireMat);
      topWire.rotation.x = Math.PI;
      topWire.position.y = coneH / 2;
      const botWire = new THREE.Mesh(new THREE.ConeGeometry(coneH, coneH, 24, 6, true), wireMat);
      botWire.position.y = -coneH / 2;

      root.add(topCone, botCone, topWire, botWire);

      // Translucent Laser Slicing Plane: y = height + tan(tilt) * x
      const planeGroup = new THREE.Group();
      planeGroup.position.y = height;
      planeGroup.rotation.z = tiltRad;
      const slicer = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 0.04, 6.8),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.35,
        })
      );
      planeGroup.add(slicer);
      root.add(planeGroup);

      // Compute exact glowing 3D conic intersection points: x^2 + z^2 = y^2 with y = height + x*tan(tilt)
      const k = Math.tan(tiltRad);
      const conicPts: THREE.Vector3[] = [];
      const steps = 180;
      for (let i = 0; i <= steps; i++) {
        const x = -2.75 + (i / steps) * 5.5;
        const y = height + k * x;
        if (Math.abs(y) > coneH) continue;
        const zSq = y * y - x * x;
        if (zSq >= 0) {
          const z = Math.sqrt(zSq);
          conicPts.push(new THREE.Vector3(x, y, z));
          conicPts.push(new THREE.Vector3(x, y, -z));
        }
      }

      if (conicPts.length > 0) {
        const dotGeo = new THREE.BufferGeometry().setFromPoints(conicPts);
        const dotMat = new THREE.PointsMaterial({ color: 0xfef08a, size: 0.17 });
        root.add(new THREE.Points(dotGeo, dotMat));
      }

      camera.position.set(5.4, 3.2, 6.8);
      camera.lookAt(0, 0, 0);

      return {
        update: (t) => {
          root.rotation.y = t * 0.25;
        },
      };
    }
  }
}
