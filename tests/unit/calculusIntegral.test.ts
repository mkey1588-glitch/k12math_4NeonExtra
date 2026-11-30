import { describe, expect, it } from 'vitest';
import {
  INTEGRAL_MAX_N,
  INTEGRAL_MIN_N,
  computeCapstoneRiemannIntegral,
  integralSubintervalsToPhase,
  phaseToIntegralSubintervals,
} from '../../src/domain/calculusIntegral';

describe('P1: Capstone Integration Studio Midpoint Riemann Model', () => {
  it('reaches exact endpoints n = 4 and n = 64 via timeline phase and direct bounds', () => {
    expect(INTEGRAL_MIN_N).toBe(4);
    expect(INTEGRAL_MAX_N).toBe(64);
    expect(phaseToIntegralSubintervals(0)).toBe(4);
    expect(phaseToIntegralSubintervals(1)).toBe(64);
    expect(integralSubintervalsToPhase(4)).toBe(0);
    expect(integralSubintervalsToPhase(64)).toBe(1);
  });

  it('computes exact value 4.9500 at b = 3 and strictly decreasing midpoint error as n increases', () => {
    const ns = [4, 8, 16, 32, 64];
    const results = ns.map((n) => computeCapstoneRiemannIntegral(3, n));

    for (const r of results) {
      expect(r.exact).toBeCloseTo(4.95, 10);
      expect(r.exact.toFixed(4)).toBe('4.9500');
      expect(r.rects).toHaveLength(r.n);
      expect(Number.isFinite(r.approximation)).toBe(true);
      expect(r.absError).toBeGreaterThan(0);
    }

    // Midpoint error decreases strictly as n increases from 4 to 64
    for (let i = 1; i < results.length; i++) {
      expect(results[i].absError).toBeLessThan(results[i - 1].absError);
    }
    expect(results[results.length - 1].absError).toBeLessThan(0.001);
  });

  it('remains strictly finite and zero at b = 0 (zero-width interval)', () => {
    const zero = computeCapstoneRiemannIntegral(0, 16);
    expect(zero.upperBound).toBe(0);
    expect(zero.width).toBe(0);
    expect(zero.dx).toBe(0);
    expect(zero.exact).toBe(0);
    expect(zero.approximation).toBe(0);
    expect(zero.absError).toBe(0);
    expect(zero.rects).toEqual([]);
    expect(Number.isNaN(zero.approximation)).toBe(false);
    expect(Number.isNaN(zero.exact)).toBe(false);
  });
});
