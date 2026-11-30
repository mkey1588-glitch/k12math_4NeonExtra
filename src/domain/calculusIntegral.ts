export const INTEGRAL_MIN_N = 4;
export const INTEGRAL_MAX_N = 64;
export const INTEGRAL_MIN_B = 0;
export const INTEGRAL_MAX_B = 4;

export interface IntegralRect {
  index: number;
  xLeft: number;
  xRight: number;
  xMid: number;
  height: number;
  area: number;
}

export interface IntegralCalculation {
  n: number;
  lowerBound: number;
  upperBound: number;
  width: number;
  dx: number;
  approximation: number;
  exact: number;
  absError: number;
  rects: IntegralRect[];
  sampleRuleLabel: string;
}

/** Integrand for the Grade 12 Capstone Motion Studio: f(x) = 0.35x^2 + 0.6 */
export function evaluateCapstoneIntegrand(x: number): number {
  return 0.35 * x * x + 0.6;
}

/** Antiderivative F(x) = (0.35/3)x^3 + 0.6x */
export function evaluateCapstoneExactIntegral(upperBound: number): number {
  const b = Math.max(INTEGRAL_MIN_B, Math.min(INTEGRAL_MAX_B, upperBound));
  if (b === 0) return 0;
  return (0.35 * b * b * b) / 3 + 0.6 * b;
}

/** Map timeline phase [0, 1] cleanly onto integer subintervals N in [4, 64] */
export function phaseToIntegralSubintervals(phase: number): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(phase) ? phase : 0));
  return Math.round(INTEGRAL_MIN_N + clamped * (INTEGRAL_MAX_N - INTEGRAL_MIN_N));
}

/** Inverse mapping from integer subintervals N in [4, 64] back to timeline phase [0, 1] */
export function integralSubintervalsToPhase(n: number): number {
  const clamped = Math.max(INTEGRAL_MIN_N, Math.min(INTEGRAL_MAX_N, Math.round(n)));
  return (clamped - INTEGRAL_MIN_N) / (INTEGRAL_MAX_N - INTEGRAL_MIN_N);
}

/**
 * Compute Midpoint Riemann Sum approximation and exact FTC integral on [0, b].
 * Guaranteed finite and well-defined at b = 0 (zero-width interval -> 0 approximation, 0 exact, 0 error).
 */
export function computeCapstoneRiemannIntegral(
  upperBound: number,
  subintervals: number
): IntegralCalculation {
  const n = Math.max(
    INTEGRAL_MIN_N,
    Math.min(INTEGRAL_MAX_N, Math.round(Number.isFinite(subintervals) ? subintervals : INTEGRAL_MIN_N))
  );
  const b = Math.max(
    INTEGRAL_MIN_B,
    Math.min(INTEGRAL_MAX_B, Number.isFinite(upperBound) ? upperBound : 0)
  );

  if (b === 0) {
    return {
      n,
      lowerBound: 0,
      upperBound: 0,
      width: 0,
      dx: 0,
      approximation: 0,
      exact: 0,
      absError: 0,
      rects: [],
      sampleRuleLabel: 'Midpoint Rule',
    };
  }

  const dx = b / n;
  const rects: IntegralRect[] = [];
  let approximation = 0;

  for (let i = 0; i < n; i++) {
    const xLeft = i * dx;
    const xRight = (i + 1) * dx;
    const xMid = (i + 0.5) * dx;
    const height = evaluateCapstoneIntegrand(xMid);
    const area = height * dx;
    approximation += area;
    rects.push({ index: i, xLeft, xRight, xMid, height, area });
  }

  const exact = evaluateCapstoneExactIntegral(b);
  const absError = Math.abs(approximation - exact);

  return {
    n,
    lowerBound: 0,
    upperBound: b,
    width: b,
    dx,
    approximation,
    exact,
    absError,
    rects,
    sampleRuleLabel: 'Midpoint Rule',
  };
}
