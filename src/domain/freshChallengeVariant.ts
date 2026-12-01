import type {
  BuilderChallengeConfig,
  ChallengeVariantKind,
  ConceptNode,
  InteractiveQuestion,
} from '../types/curriculum';
import { getFractionUnitName } from './fractionBuilder';

export interface ResolvedChallengeSet {
  variantKind: ChallengeVariantKind;
  variantLabel: string;
  builderTask: BuilderChallengeConfig;
  questions: InteractiveQuestion[];
}

/** Handcrafted fresh alternative challenges for flagship concepts across grade bands */
const HANDCRAFTED_FRESH_VARIANTS: Record<
  string,
  { builderTask: BuilderChallengeConfig; questions: InteractiveQuestion[] }
> = {
  'g12-integrals-ftc': {
    builderTask: {
      mode: 'count',
      instruction:
        'Fresh Verification: Use the Fundamental Theorem of Calculus to find the EXACT area under y = 3x² from x = 0 to x = 3 (compute F(3) − F(0) where F(x) = x³).',
      storyContext: 'Fresh FTC verification item: ∫₀³ 3x² dx = [x³]₀³.',
      targets: { count: 27 },
      initial: { count: 0 },
      hint: 'Because d/dx(x³) = 3x², substitute the upper and lower limits into F(x) = x³ and subtract: 3³ − 0³.',
      successNote: 'Independent FTC verification nailed! ∫₀³ 3x² dx = 3³ − 0³ = 27!',
    },
    questions: [
      {
        id: 'g12-in-fresh-1',
        scenario: 'A probe accelerates with velocity v(t) = 2t meters/second from t = 0 to t = 4 seconds.',
        prompt: 'How many TOTAL METERS does the probe travel (∫₀⁴ 2t dt)?',
        formula: '\\int_0^4 2t\\,dt = [t^2]_0^4',
        options: ['8 meters', '16 meters', '32 meters', '12 meters'],
        correctIndex: 1,
        hint: 'Antiderivative of 2t is t². Compute 4² − 0² (or triangle area ½ · 4 · 8).',
        explanation: '[t²]₀⁴ = 4² − 0² = 16 meters traveled!',
      },
      {
        id: 'g12-in-fresh-2',
        scenario: 'Evaluate the definite integral ∫₁² 6x dx using the Fundamental Theorem of Calculus.',
        prompt: 'What is the exact value of ∫₁² 6x dx?',
        formula: '\\int_1^2 6x\\,dx = [3x^2]_1^2',
        options: ['6', '9', '12', '15'],
        correctIndex: 1,
        hint: 'Antiderivative of 6x is 3x². Subtract 3(1²) from 3(2²).',
        explanation: '3(2²) − 3(1²) = 12 − 3 = 9!',
      },
      {
        id: 'g12-in-fresh-3',
        scenario: 'Evaluate the definite integral ∫₀² 4x³ dx using the Fundamental Theorem of Calculus.',
        prompt: 'What is the exact value of ∫₀² 4x³ dx?',
        formula: '\\int_0^2 4x^3\\,dx = [x^4]_0^2',
        options: ['8', '12', '16', '32'],
        correctIndex: 2,
        hint: 'Antiderivative of 4x³ is x⁴. Evaluate 2⁴ − 0⁴.',
        explanation: '2⁴ − 0⁴ = 16!',
      },
    ],
  },

  'g4-equivalent-fractions': {
    builderTask: {
      mode: 'fraction',
      instruction:
        'Fresh Verification: A recipe calls for 3/4 cup, but your pitcher is marked in EIGHTHS! Shade the equivalent number of eighths.',
      storyContext: 'Find how many 1/8 slices equal 3/4.',
      targets: { num: 6, den: 8 },
      initial: { num: 1, den: 8 },
      requestedUnit: 'eighths',
      sourceFraction: { num: 3, den: 4 },
      hint: 'Multiply both numerator and denominator of 3/4 by 2 to convert fourths into eighths.',
      successNote: 'Independent equivalence verified! 3/4 = 6/8!',
    },
    questions: [
      {
        id: 'g4-ef-fresh-1',
        scenario: 'Use the Halfway Benchmark (1/2) to compare quickly!',
        prompt: 'Which fraction is GREATER: 7/10 or 2/5?',
        formula: '\\frac{7}{10} \\;\\square\\; \\frac{2}{5}',
        options: ['2/5 is greater', '7/10 is greater', 'They are equal', 'Cannot compare'],
        correctIndex: 1,
        hint: 'Convert 2/5 to tenths (4/10) or compare both against 1/2 (5/10).',
        explanation: '7/10 > 5/10 = 1/2 while 2/5 = 4/10 < 1/2, so 7/10 is greater!',
      },
      {
        id: 'g4-ef-fresh-2',
        scenario: 'You pour 4/10 liter of juice and then add 35/100 liter more.',
        prompt: 'How much juice is in the pitcher now?',
        formula: '\\frac{4}{10} + \\frac{35}{100} = ?',
        options: ['39/110', '39/100', '75/100', '75/10'],
        correctIndex: 2,
        hint: 'Rewrite 4/10 as 40/100 before adding hundredths.',
        explanation: '40/100 + 35/100 = 75/100 liter!',
      },
      {
        id: 'g4-ef-fresh-3',
        scenario: 'Simplify the fraction 10/15 to lowest terms.',
        prompt: 'Which fraction is equivalent to 10/15?',
        formula: '\\frac{10}{15} = ?',
        options: ['1/3', '2/3', '3/5', '4/5'],
        correctIndex: 1,
        hint: 'Divide numerator and denominator by their common factor 5.',
        explanation: '10 ÷ 5 = 2 and 15 ÷ 5 = 3, so 10/15 = 2/3!',
      },
    ],
  },

  'k-counting-subitizing': {
    builderTask: {
      mode: 'ten-frame',
      instruction:
        'Fresh Verification: Light up exactly 9 glowing lanterns in the ten-frame (one full top row of 5 plus 4 more!).',
      storyContext: 'Nine fireflies are ready for a fresh lantern check.',
      targets: { count: 9 },
      initial: { count: 0 },
      hint: 'Fill all 5 top windows first, then leave just 1 bottom window dark.',
      successNote: 'Independent ten-frame check complete! 5 + 4 = 9!',
    },
    questions: [
      {
        id: 'k-cs-fresh-1',
        scenario: 'A ten-frame has all 5 top slots filled and 2 glowing berries on the bottom row.',
        prompt: 'How many berries are in the frame altogether?',
        options: ['6 berries', '7 berries', '8 berries', '9 berries'],
        correctIndex: 1,
        hint: 'Start at 5 for the full top row and count on 2 more.',
        explanation: '5 + 2 = 7 glowing berries!',
      },
      {
        id: 'k-cs-fresh-2',
        scenario: 'A carton holds 10 eggs. There are already 6 eggs inside.',
        prompt: 'How many more eggs are needed to fill all 10 spots?',
        formula: '6 + \\square = 10',
        options: ['3 more', '4 more', '5 more', '6 more'],
        correctIndex: 1,
        hint: 'Count on from 6 to 10.',
        explanation: '6 + 4 = 10 — Friends of Ten!',
      },
      {
        id: 'k-cs-fresh-3',
        scenario: 'You line up 8 pebbles in a row and then gather them into a circle without adding or removing any.',
        prompt: 'How many pebbles do you have now?',
        options: ['Still 8 pebbles', 'Now 9 pebbles', 'Now 7 pebbles', 'Now 10 pebbles'],
        correctIndex: 0,
        hint: 'Rearranging objects never changes the count.',
        explanation: 'Conservation of number: still 8 pebbles!',
      },
    ],
  },
};

/**
 * Generates a mathematically sound fresh alternative builder task for any concept
 * so a learner who previously needed hints or corrections always gets a fresh target.
 */
function buildGenericFreshBuilder(base: BuilderChallengeConfig): BuilderChallengeConfig {
  const mode = base.mode;

  if (mode === 'ten-frame') {
    const prev = base.targets.count ?? 8;
    const fresh = prev === 9 ? 7 : prev === 8 ? 6 : 9;
    return {
      ...base,
      instruction: `Fresh Verification: Light up exactly ${fresh} glowing lanterns in the ten-frame without hints.`,
      storyContext: `Independent ten-frame verification target: ${fresh} of 10.`,
      targets: { count: fresh },
      initial: { count: 0 },
      hint: `Fill the top row of 5 first, then add ${Math.max(0, fresh - 5)} on the bottom row.`,
      successNote: `Independent ten-frame mastery verified: ${fresh} of 10!`,
    };
  }

  if (mode === 'count') {
    const prev = base.targets.count ?? 10;
    const fresh = prev >= 20 ? prev - 3 : prev + 3;
    return {
      ...base,
      instruction: `Fresh Verification: Build the exact target quantity ${fresh} independently using the block controls.`,
      storyContext: `Fresh independent target value: ${fresh}.`,
      targets: { count: fresh },
      initial: { count: 0 },
      hint: `Combine tens (${Math.floor(fresh / 10)} × 10) and ones (${fresh % 10}) to reach ${fresh}.`,
      successNote: `Independent count verified: ${fresh}!`,
    };
  }

  if (mode === 'array') {
    const r0 = base.targets.rows ?? 3;
    const c0 = base.targets.cols ?? 4;
    const r = r0 === 4 ? 3 : 4;
    const c = c0 === 5 ? 6 : 5;
    return {
      ...base,
      instruction: `Fresh Verification: Build a rectangular array with ${r} rows and ${c} columns (${r * c} tiles total).`,
      storyContext: `Independent rectangular area check: ${r} × ${c} = ${r * c}.`,
      targets: { rows: r, cols: c },
      initial: { rows: 1, cols: 1 },
      hint: `Set Rows to ${r} and Columns to ${c}.`,
      successNote: `Independent array verified: ${r} × ${c} = ${r * c}!`,
    };
  }

  if (mode === 'fraction') {
    const den0 = base.targets.den ?? 4;
    const freshDen = den0 === 6 ? 8 : den0 === 8 ? 6 : 8;
    const freshNum = freshDen === 8 ? 6 : 4;
    const src = freshDen === 8 ? { num: 3, den: 4 } : { num: 2, den: 3 };
    const unit = getFractionUnitName(freshDen);
    return {
      ...base,
      instruction: `Fresh Verification: Express ${src.num}/${src.den} in ${unit} (denominator ${freshDen}) by adjusting Denominator and Numerator.`,
      storyContext: `Find how many 1/${freshDen} slices equal ${src.num}/${src.den}.`,
      targets: { num: freshNum, den: freshDen },
      initial: { num: 1, den: freshDen },
      requestedUnit: unit,
      sourceFraction: src,
      hint: `Multiply both parts of ${src.num}/${src.den} by ${freshDen / src.den} to convert into ${unit}.`,
      successNote: `Independent fraction equivalence verified: ${src.num}/${src.den} = ${freshNum}/${freshDen}!`,
    };
  }

  if (mode === 'balance') {
    const coeff = base.initial?.coeff ?? 1;
    const leftConst = base.initial?.leftConst ?? 3;
    const prevX = base.targets.x ?? 5;
    const freshX = prevX === 7 ? 4 : 7;
    const freshRight = coeff * freshX + leftConst;
    return {
      ...base,
      instruction: `Fresh Verification: Balance the equation ${coeff > 1 ? `${coeff}x` : 'x'} ${leftConst >= 0 ? `+ ${leftConst}` : `− ${Math.abs(leftConst)}`} = ${freshRight} by solving for x.`,
      storyContext: `Independent balance check for x.`,
      targets: { x: freshX },
      initial: { ...(base.initial ?? {}), x: 1, coeff, leftConst, rightConst: freshRight },
      hint: `Undo the constant (${leftConst}) on both sides first${coeff > 1 ? `, then divide by ${coeff}` : ''}.`,
      successNote: `Independent balance verified: x = ${freshX}!`,
    };
  }

  if (mode === 'line-match' || mode === 'derivative-match') {
    const prevM = base.targets.m ?? 2;
    const prevB = base.targets.b ?? 1;
    const freshM = prevM === 1 ? 2 : 1;
    const freshB = prevB === 2 ? -1 : 2;
    return {
      ...base,
      mode: 'line-match',
      instruction: `Fresh Verification: Match the target linear trail y = ${freshM}x ${freshB >= 0 ? `+ ${freshB}` : `− ${Math.abs(freshB)}`} independently!`,
      storyContext: `Tune Slope (m = ${freshM}) and Y-Intercept (b = ${freshB}).`,
      targets: { m: freshM, b: freshB },
      initial: { m: -1, b: 0 },
      hint: `Check where the dashed gold trail crosses the y-axis (b = ${freshB}) and how much it rises per 1 unit right (m = ${freshM}).`,
      successNote: `Independent line match verified: y = ${freshM}x ${freshB >= 0 ? `+ ${freshB}` : `− ${Math.abs(freshB)}`}!`,
    };
  }

  if (mode === 'parabola-match') {
    const freshA = (base.targets.a ?? -1) === -1 ? 1 : -1;
    const freshH = (base.targets.h ?? 2) === 1 ? -1 : 1;
    const freshK = freshA === 1 ? -2 : 3;
    return {
      ...base,
      instruction: `Fresh Verification: Match the parabola with curvature a = ${freshA} and vertex (${freshH}, ${freshK}).`,
      storyContext: `Align y = ${freshA === -1 ? '−' : ''}(x ${freshH >= 0 ? `− ${freshH}` : `+ ${Math.abs(freshH)}`})² ${freshK >= 0 ? `+ ${freshK}` : `− ${Math.abs(freshK)}`}.`,
      targets: { a: freshA, h: freshH, k: freshK },
      initial: { a: -freshA, h: 0, k: 0 },
      hint: `Set curvature a = ${freshA}, then slide vertex (h, k) to (${freshH}, ${freshK}).`,
      successNote: `Independent parabola match verified at vertex (${freshH}, ${freshK})!`,
    };
  }

  // wave-match
  const freshAmp = (base.targets.amp ?? 2) === 2 ? 3 : 2;
  const freshFreq = (base.targets.freq ?? 2) === 2 ? 1 : 2;
  return {
    ...base,
    instruction: `Fresh Verification: Tune the wave to Amplitude A = ${freshAmp} and Frequency B = ${freshFreq} (y = ${freshAmp} sin(${freshFreq}x)).`,
    storyContext: `Independent harmonic wave verification.`,
    targets: { amp: freshAmp, freq: freshFreq },
    initial: { amp: 1, freq: 3 },
    hint: `Measure the peak height for Amplitude (${freshAmp}) and count cycles for Frequency (${freshFreq}).`,
    successNote: `Independent wave resonance verified: y = ${freshAmp} sin(${freshFreq}x)!`,
  };
}

/** Rotate answer choices deterministically on generic fresh missions so memorized option letters cannot be reused */
function rotateMissionOptions(questions: InteractiveQuestion[]): InteractiveQuestion[] {
  return questions.map((q, idx) => {
    const shift = (idx + 1) % q.options.length;
    const rotated = q.options.map((_, i) => q.options[(i + shift) % q.options.length]);
    const nextCorrect = (q.correctIndex - shift + q.options.length) % q.options.length;
    return {
      ...q,
      id: `${q.id}-fresh`,
      options: rotated,
      correctIndex: nextCorrect,
    };
  });
}

export function resolveChallengeSet(
  concept: ConceptNode,
  variantKind: ChallengeVariantKind
): ResolvedChallengeSet {
  if (variantKind === 'primary') {
    return {
      variantKind: 'primary',
      variantLabel: 'Standard Challenge',
      builderTask: concept.challenge.builderTask,
      questions: concept.challenge.questions,
    };
  }

  const handcrafted = HANDCRAFTED_FRESH_VARIANTS[concept.id];
  if (handcrafted) {
    return {
      variantKind: 'fresh',
      variantLabel: 'Fresh Alternative Challenge',
      builderTask: handcrafted.builderTask,
      questions: handcrafted.questions,
    };
  }

  return {
    variantKind: 'fresh',
    variantLabel: 'Fresh Alternative Challenge',
    builderTask: buildGenericFreshBuilder(concept.challenge.builderTask),
    questions: rotateMissionOptions(concept.challenge.questions),
  };
}
