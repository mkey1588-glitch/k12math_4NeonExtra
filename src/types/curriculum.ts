export type CognitiveStageId = 'sprout' | 'harbor' | 'spire' | 'observatory';

export type MathDomainId =
  | 'number'
  | 'algebra'
  | 'geometry'
  | 'data'
  | 'trig'
  | 'calculus';

export type GradeLevel =
  | 'K'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | '11'
  | '12';

export type ExplanationLens = 'concrete' | 'visual' | 'formal';

export type ProfileMode = 'learner' | 'demo';

export type BuilderAttemptStatus = 'not_attempted' | 'skipped' | 'incorrect' | 'correct';

export type SpatialLab3DType =
  | 'counting-blocks'
  | 'fraction-sculptor'
  | 'array-volume'
  | 'polyhedra-net'
  | 'balance-scale'
  | 'coord-landscape'
  | 'pythagoras-transform'
  | 'unit-circle-wave'
  | 'vector-matrix'
  | 'probability-galton'
  | 'calculus-riemann'
  | 'number-line-jump'
  | 'clock-measure'
  | 'conic-section';

export type Motion2DType =
  | 'ten-frame-jump'
  | 'shape-sort-morph'
  | 'number-line-hop'
  | 'base10-regroup'
  | 'balance-steps'
  | 'clock-ruler-sim'
  | 'area-array'
  | 'fraction-morph'
  | 'ratio-scale'
  | 'data-distribution'
  | 'linear-slope'
  | 'pythagoras-proof'
  | 'quadratic-morph'
  | 'exponential-curve'
  | 'unit-circle-sim'
  | 'vector-transform'
  | 'calculus-tangent'
  | 'calculus-integral';

export type ChallengeModeType =
  | 'builder-blocks'
  | 'fraction-builder'
  | 'balance-forge'
  | 'graph-matcher'
  | 'mission-scenario'
  | 'combo-trial'
  | 'logic-detective';

export interface CognitiveStageMeta {
  id: CognitiveStageId;
  name: string;
  subtitle: string;
  grades: string;
  ageRange: string;
  piagetStage: string;
  pedagogyFocus: string;
  mentorName: string;
  mentorTitle: string;
  mentorGreeting: string;
  accentHex: string;
  secondaryHex: string;
  glowClass: string;
  badgeBg: string;
  ringColor: string;
}

export interface MathDomainMeta {
  id: MathDomainId;
  name: string;
  shortName: string;
  colorHex: string;
  description: string;
  iconName: string;
}

export interface ExplanationApproach {
  title: string;
  tagline: string;
  mentorQuote: string;
  storyScenario: string;
  realLifeExamples: string[];
  keySteps: { label: string; detail: string; formula?: string }[];
  ahaInsight: string;
}

export interface CrossLink {
  targetId: string;
  relation: string;
}

export interface InteractiveQuestion {
  id: string;
  scenario: string;
  prompt: string;
  formula?: string;
  options: string[];
  correctIndex: number;
  hint: string;
  explanation: string;
  visualCue?: {
    kind: 'blocks' | 'fraction' | 'numberline' | 'graph' | 'triangle' | 'equation' | 'bars';
    params: Record<string, number | string>;
  };
}

export interface BuilderChallengeConfig {
  mode:
    | 'count'
    | 'ten-frame'
    | 'array'
    | 'fraction'
    | 'balance'
    | 'line-match'
    | 'parabola-match'
    | 'wave-match'
    | 'derivative-match';
  instruction: string;
  storyContext: string;
  targets: Record<string, number>;
  initial?: Record<string, number>;
  hint: string;
  successNote: string;
  /** Optional explicit unit label (e.g., "sixths") for fraction tasks */
  requestedUnit?: string;
  /** Optional reference equivalent fraction (e.g., 2/3 expressed in sixths -> 4/6) */
  sourceFraction?: { num: number; den: number };
}

export interface ConceptNode {
  id: string;
  title: string;
  shortTitle: string;
  grade: GradeLevel;
  gradeNumeric: number; // 0 for K, 1..12
  stage: CognitiveStageId;
  domain: MathDomainId;
  tagline: string;
  essentialQuestion: string;
  formulaSpotlight: string;
  /** Prerequisite concept IDs (strict logical dependencies) */
  prerequisites: string[];
  /** Non-prerequisite thematic bridges across domains or distant grades */
  crossLinks: CrossLink[];
  /** Position in 3D Galaxy & 2D Blueprint (normalized coordinates) */
  mapPos: { x: number; y: number; z: number };
  /** Three cognitive-stage-calibrated explanatory approaches */
  explanations: Record<ExplanationLens, ExplanationApproach>;
  /** Bespoke 3D Three.js spatial lab configuration */
  lab3D: {
    type: SpatialLab3DType;
    title: string;
    prompt: string;
    preset: Record<string, number>;
  };
  /** 2D interactive animation studio configuration */
  motion2D: {
    type: Motion2DType;
    title: string;
    caption: string;
    preset: Record<string, number>;
  };
  /** Multi-format game challenge configuration */
  challenge: {
    primaryMode: ChallengeModeType;
    arenaTitle: string;
    missionBrief: string;
    builderTask: BuilderChallengeConfig;
    questions: InteractiveQuestion[];
  };
}

export interface ChallengeEvidenceInput {
  attemptId: string;
  builderStatus: BuilderAttemptStatus;
  missionCorrectCount: number;
  missionTotalCount: number;
  score: number;
  completedAt?: number;
}

export type ChallengeOutcomeKind = 'no_evidence' | 'practice_only' | 'mastered';

export interface ChallengeEvidenceRecord {
  attemptId: string;
  builderStatus: BuilderAttemptStatus;
  missionCorrectCount: number;
  missionTotalCount: number;
  totalCorrect: number;
  totalItems: number;
  score: number;
  assessedStars: number;
  outcome: ChallengeOutcomeKind;
  masteryXpAwarded: number;
  practiceXpAwarded: number;
  firstMasteryBonusAwarded: boolean;
  completedAt: number;
}

export interface ConceptProgress {
  completedLenses: ExplanationLens[];
  explored3D: boolean;
  explored2D: boolean;
  /** Verified assessed mastery stars (0..3). Never populated without mathematical evidence. */
  stars: number;
  assessedStars: number;
  bestScore: number;
  /** Total completed challenge submissions (including zero-evidence and practice runs). */
  attempts: number;
  /** Runs that met assessed mastery threshold (assessedStars >= 1). */
  assessedAttempts: number;
  /** Runs completed without earning mastery (score === 0 or below mastery threshold). */
  practiceCompletions: number;
  firstMasteryBonusClaimed: boolean;
  practiceRewardClaimed: boolean;
  highestRewardedStars: number;
  highestRewardedScore: number;
  /** Set when migrated from a legacy v1 record lacking verifiable mastery evidence. */
  legacyPracticeOnly?: boolean;
  lastEvidence?: ChallengeEvidenceRecord;
  processedAttemptIds?: string[];
  lastPlayedAt?: number;
}

export interface GameProgressState {
  schemaVersion: 2;
  profileMode: ProfileMode;
  /** Total XP = practiceXp + masteryXp */
  xp: number;
  practiceXp: number;
  masteryXp: number;
  streakDays: number;
  explorerMode: boolean;
  muted: boolean;
  selectedStageFilter: CognitiveStageId | 'all';
  selectedDomainFilter: MathDomainId | 'all';
  concepts: Record<string, ConceptProgress>;
  unlockedBadges: string[];
}
