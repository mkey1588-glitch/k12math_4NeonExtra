export type FractionEvaluationStatus = 'correct' | 'equivalent_wrong_unit' | 'incorrect_value';

export interface FractionEvaluationResult {
  status: FractionEvaluationStatus;
  passed: boolean;
  message: string;
  requestedUnitName: string;
  currentUnitName: string;
}

const UNIT_NAMES: Record<number, string> = {
  1: 'wholes',
  2: 'halves',
  3: 'thirds',
  4: 'fourths',
  5: 'fifths',
  6: 'sixths',
  7: 'sevenths',
  8: 'eighths',
  9: 'ninths',
  10: 'tenths',
  11: 'elevenths',
  12: 'twelfths',
};

export function getFractionUnitName(denominator: number): string {
  const d = Math.max(1, Math.round(denominator));
  return UNIT_NAMES[d] ?? `${d}ths`;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function simplifyFraction(num: number, den: number): { num: number; den: number } {
  const g = gcd(num, den);
  return { num: num / g, den: den / g };
}

/**
 * Evaluates a learner's fraction submission against a target fraction expressed in a specific unit.
 * Distinguishes:
 * - Exact match (`correct`): right value AND right denominator/unit, with equivalence explanation.
 * - Equivalent in wrong unit (`equivalent_wrong_unit`): mathematically equal value, wrong denominator.
 * - Incorrect value (`incorrect_value`): mathematically unequal value, with directional actionable guidance.
 */
export function evaluateFractionSubmission(params: {
  num: number;
  den: number;
  targetNum: number;
  targetDen: number;
  sourceFraction?: { num: number; den: number };
  successNote?: string;
}): FractionEvaluationResult {
  const num = Math.round(params.num);
  const den = Math.max(1, Math.round(params.den));
  const targetNum = Math.round(params.targetNum);
  const targetDen = Math.max(1, Math.round(params.targetDen));

  const requestedUnitName = getFractionUnitName(targetDen);
  const currentUnitName = getFractionUnitName(den);

  const simplified = params.sourceFraction ?? simplifyFraction(targetNum, targetDen);
  const refLabel = `${simplified.num}/${simplified.den}`;
  const targetLabel = `${targetNum}/${targetDen}`;
  const currentLabel = `${num}/${den}`;

  const isExact = num === targetNum && den === targetDen;
  const isEquivalentValue = num * targetDen === targetNum * den;

  if (isExact) {
    const scaleFactor =
      simplified.den > 0 && targetDen % simplified.den === 0 ? targetDen / simplified.den : null;
    const relationship =
      scaleFactor && scaleFactor > 1
        ? `${refLabel} = (${simplified.num} × ${scaleFactor})/(${simplified.den} × ${scaleFactor}) = ${targetLabel} in ${requestedUnitName}.`
        : `${targetLabel} is ${targetNum} equal ${requestedUnitName} out of ${targetDen}.`;

    const prefix = params.successNote ? `${params.successNote} ` : '';
    return {
      status: 'correct',
      passed: true,
      message: `${prefix}${relationship}`.trim(),
      requestedUnitName,
      currentUnitName,
    };
  }

  if (isEquivalentValue && den !== targetDen) {
    return {
      status: 'equivalent_wrong_unit',
      passed: false,
      message: `${currentLabel} is equivalent in value to ${targetLabel}, but this task requires ${requestedUnitName} (denominator ${targetDen}), not ${currentUnitName}. Change Denominator to ${targetDen} and scale Numerator to match the same share.`,
      requestedUnitName,
      currentUnitName,
    };
  }

  // Incorrect mathematical value
  const currentVal = num / den;
  const targetVal = targetNum / targetDen;
  const comparison = currentVal < targetVal ? 'smaller than' : 'greater than';

  if (den === targetDen) {
    const action = currentVal < targetVal ? 'increase' : 'decrease';
    const refText = refLabel !== targetLabel ? `${refLabel} (${targetLabel})` : targetLabel;
    return {
      status: 'incorrect_value',
      passed: false,
      message: `${currentLabel} is ${comparison} ${refText}. You already have the requested unit of ${requestedUnitName} (denominator ${targetDen}) — ${action} the Numerator from ${num} to match ${refLabel}.`,
      requestedUnitName,
      currentUnitName,
    };
  }

  return {
    status: 'incorrect_value',
    passed: false,
    message: `${currentLabel} is ${comparison} ${refLabel} and uses ${currentUnitName} instead of the requested ${requestedUnitName} (denominator ${targetDen}). Set Denominator to ${targetDen} first, then adjust Numerator.`,
    requestedUnitName,
    currentUnitName,
  };
}
