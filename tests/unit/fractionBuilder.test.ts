import { describe, expect, it } from 'vitest';
import {
  evaluateFractionSubmission,
  getFractionUnitName,
} from '../../src/domain/fractionBuilder';

describe('P1: Fraction Builder Evaluation & Unit Distinction', () => {
  const targetParams = {
    targetNum: 4,
    targetDen: 6,
    sourceFraction: { num: 2, den: 3 },
    successNote: 'Masterful equivalence! 2/3 = 4/6!',
  };

  it('exposes accurate human-readable unit names', () => {
    expect(getFractionUnitName(2)).toBe('halves');
    expect(getFractionUnitName(3)).toBe('thirds');
    expect(getFractionUnitName(4)).toBe('fourths');
    expect(getFractionUnitName(6)).toBe('sixths');
    expect(getFractionUnitName(10)).toBe('tenths');
  });

  it('rejects 1/6 for a 2/3 target expressed in sixths with an actionable message', () => {
    const res = evaluateFractionSubmission({
      ...targetParams,
      num: 1,
      den: 6,
    });

    expect(res.passed).toBe(false);
    expect(res.status).toBe('incorrect_value');
    expect(res.requestedUnitName).toBe('sixths');
    expect(res.message).toMatch(/1\/6/);
    expect(res.message).toMatch(/smaller than/i);
    expect(res.message).toMatch(/sixths/i);
    expect(res.message).toMatch(/increase the Numerator/i);
  });

  it('distinguishes an equivalent value written in another unit (2/3 or 6/9) from an incorrect value when sixths are required', () => {
    const asThirds = evaluateFractionSubmission({
      ...targetParams,
      num: 2,
      den: 3,
    });
    expect(asThirds.passed).toBe(false);
    expect(asThirds.status).toBe('equivalent_wrong_unit');
    expect(asThirds.message).toMatch(/equivalent/i);
    expect(asThirds.message).toMatch(/sixths/i);
    expect(asThirds.message).toMatch(/denominator 6/i);

    const asNinths = evaluateFractionSubmission({
      ...targetParams,
      num: 6,
      den: 9,
    });
    expect(asNinths.passed).toBe(false);
    expect(asNinths.status).toBe('equivalent_wrong_unit');

    // Contrast with an incorrect value in another unit (1/3)
    const wrongValueOtherUnit = evaluateFractionSubmission({
      ...targetParams,
      num: 1,
      den: 3,
    });
    expect(wrongValueOtherUnit.passed).toBe(false);
    expect(wrongValueOtherUnit.status).toBe('incorrect_value');
  });

  it('accepts 4/6 and explains the equivalence relationship to 2/3', () => {
    const res = evaluateFractionSubmission({
      ...targetParams,
      num: 4,
      den: 6,
    });

    expect(res.passed).toBe(true);
    expect(res.status).toBe('correct');
    expect(res.message).toContain('2/3');
    expect(res.message).toContain('4/6');
    expect(res.message).toMatch(/sixths/i);
  });
});
