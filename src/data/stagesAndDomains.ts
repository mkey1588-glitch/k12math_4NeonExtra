import type {
  CognitiveStageId,
  CognitiveStageMeta,
  MathDomainId,
  MathDomainMeta,
} from '../types/curriculum';

export const COGNITIVE_STAGES: Record<CognitiveStageId, CognitiveStageMeta> = {
  sprout: {
    id: 'sprout',
    name: 'Sprout Meadow',
    subtitle: 'Playful Concrete Discovery',
    grades: 'Grades K–2',
    ageRange: 'Ages 5–8',
    piagetStage: 'Preoperational → Early Concrete (Bruner Enactive)',
    pedagogyFocus:
      'Tactile counting objects, everyday storytelling, grouping into tens, and hands-on shape play before abstract symbols.',
    mentorName: 'Pip the Lantern Firefly',
    mentorTitle: 'Meadow Play Guide',
    mentorGreeting: 'Let’s count fireflies, stack glowing blocks, and spot hidden patterns together!',
    accentHex: '#34d399',
    secondaryHex: '#fbbf24',
    glowClass: 'shadow-emerald-500/30',
    badgeBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    ringColor: '#34d399',
  },
  harbor: {
    id: 'harbor',
    name: 'Artisan Harbor',
    subtitle: 'Visual Models & Builders',
    grades: 'Grades 3–5',
    ageRange: 'Ages 8–11',
    piagetStage: 'Concrete Operational (Bruner Iconic)',
    pedagogyFocus:
      'Reversible operations, conservation of area & volume, visual fraction bars/pies, rectangular area models, and multi-step craft scenarios.',
    mentorName: 'Captain Gear',
    mentorTitle: 'Harbor Architect',
    mentorGreeting: 'Every crate, sail, and blueprint in the harbor runs on area, fractions, and clever grouping!',
    accentHex: '#38bdf8',
    secondaryHex: '#fb923c',
    glowClass: 'shadow-sky-500/30',
    badgeBg: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
    ringColor: '#38bdf8',
  },
  spire: {
    id: 'spire',
    name: 'Clockwork Spire',
    subtitle: 'Proportional & Algebraic Systems',
    grades: 'Grades 6–8',
    ageRange: 'Ages 11–14',
    piagetStage: 'Transitional → Early Formal Operational',
    pedagogyFocus:
      'Bridging physical models (balance beams, ramps, nets) into variables, proportional reasoning, coordinate space, and deductive geometry.',
    mentorName: 'Ada the Cartographer',
    mentorTitle: 'Spire Systems Engineer',
    mentorGreeting: 'Once you see the hidden rate or balance rule, any puzzle unlocks into a clear map!',
    accentHex: '#a78bfa',
    secondaryHex: '#2dd4bf',
    glowClass: 'shadow-violet-500/30',
    badgeBg: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
    ringColor: '#a78bfa',
  },
  observatory: {
    id: 'observatory',
    name: 'Astral Observatory',
    subtitle: 'Abstract Modeling & Calculus',
    grades: 'Grades 9–12',
    ageRange: 'Ages 14–18',
    piagetStage: 'Formal Operational & Hypothetico-Deductive (Bruner Symbolic)',
    pedagogyFocus:
      'Unifying algebraic abstraction with dynamic 3D intuition: conic orbits, wave harmonics, linear transformations, inference, derivatives, and integrals.',
    mentorName: 'Professor Nova',
    mentorTitle: 'Chief Astronomer of Proof',
    mentorGreeting: 'Mathematics is the telescope that reveals motion, waves, curvature, and infinity.',
    accentHex: '#fbbf24',
    secondaryHex: '#f472b6',
    glowClass: 'shadow-amber-500/30',
    badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    ringColor: '#fbbf24',
  },
};

export const STAGE_ORDER: CognitiveStageId[] = ['sprout', 'harbor', 'spire', 'observatory'];

export const MATH_DOMAINS: Record<MathDomainId, MathDomainMeta> = {
  number: {
    id: 'number',
    name: 'Number & Quantity',
    shortName: 'Numbers',
    colorHex: '#34d399',
    description: 'Counting, base-10 structure, fractions, decimals, ratios, and number systems.',
    iconName: 'Hash',
  },
  algebra: {
    id: 'algebra',
    name: 'Algebra & Functions',
    shortName: 'Algebra',
    colorHex: '#38bdf8',
    description: 'Patterns, balance equations, linear models, quadratics, exponentials, and logarithms.',
    iconName: 'FunctionSquare',
  },
  geometry: {
    id: 'geometry',
    name: 'Geometry & Spatial Craft',
    shortName: 'Geometry',
    colorHex: '#fb923c',
    description: '2D/3D solids, nets, area, volume, transformations, proofs, conics, and linear algebra.',
    iconName: 'Box',
  },
  data: {
    id: 'data',
    name: 'Measurement, Data & Stats',
    shortName: 'Data & Stats',
    colorHex: '#f472b6',
    description: 'Time, length, graphs, probability distributions, regression, and statistical inference.',
    iconName: 'BarChart3',
  },
  trig: {
    id: 'trig',
    name: 'Trigonometry & Waves',
    shortName: 'Trig & Waves',
    colorHex: '#a78bfa',
    description: 'Right-triangle ratios, radians, the unit circle, periodic waves, and acoustics.',
    iconName: 'Waves',
  },
  calculus: {
    id: 'calculus',
    name: 'Calculus & Change',
    shortName: 'Calculus',
    colorHex: '#fbbf24',
    description: 'Limits, instantaneous velocity, tangent curvature, Riemann accumulation, and integrals.',
    iconName: 'TrendingUp',
  },
};

export const DOMAIN_ORDER: MathDomainId[] = [
  'number',
  'algebra',
  'geometry',
  'data',
  'trig',
  'calculus',
];

export const EXPLORER_RANKS = [
  { minXp: 0, title: 'Starlight Apprentice', icon: '✦' },
  { minXp: 250, title: 'Pattern Pathfinder', icon: '◈' },
  { minXp: 650, title: 'Geometry Artisan', icon: '❖' },
  { minXp: 1200, title: 'Equation Navigator', icon: '✧' },
  { minXp: 2000, title: 'Harmonic Weaver', icon: '❂' },
  { minXp: 3200, title: 'Grand Lumina Scholar', icon: '✵' },
];

export function getRankForXp(xp: number) {
  let current = EXPLORER_RANKS[0];
  let next: (typeof EXPLORER_RANKS)[number] | null = EXPLORER_RANKS[1];
  for (let i = 0; i < EXPLORER_RANKS.length; i++) {
    if (xp >= EXPLORER_RANKS[i].minXp) {
      current = EXPLORER_RANKS[i];
      next = EXPLORER_RANKS[i + 1] ?? null;
    }
  }
  return { current, next };
}
