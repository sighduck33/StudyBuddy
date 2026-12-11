import { describe, expect, it } from 'vitest';
import {
  checkAntiderivative,
  checkDerivative,
  checkEquivalence,
  evaluateExpression,
  verifyTutorResponse,
} from '../server/mathEngine';

describe('mathEngine verification utilities', () => {
  it('verifies symbolic algebraic equivalence via Nerdamer', () => {
    const result = checkEquivalence('(x + 2)^2', 'x^2 + 4*x + 4', 'x');
    expect(result.passed).toBe(true);
    expect(result.method).toBe('symbolic');
  });

  it('detects algebraic discrepancies accurately', () => {
    const result = checkEquivalence('(x + 2)^2', 'x^2 + 4', 'x');
    expect(result.passed).toBe(false);
  });

  it('verifies derivatives symbolically', () => {
    const result = checkDerivative('x^3 + sin(x)', '3*x^2 + cos(x)', 'x');
    expect(result.passed).toBe(true);
    expect(result.method).toBe('symbolic');
  });

  it('verifies antiderivatives by differentiating the result', () => {
    const result = checkAntiderivative('3*x^2 + 2*x', 'x^3 + x^2 + C', 'x');
    expect(result.passed).toBe(true);
  });

  it('evaluates numerical expressions with Math.js', () => {
    const result = evaluateExpression('det([[4, 1], [2, 3]])');
    expect(result.passed).toBe(true);
    expect(result.computed).toBe('10');
  });

  it('reports unverifiable honestly when response is a formal proof without algebraic equalities', () => {
    const proofText = `
Suppose for contradiction that $\\sqrt{2}$ is rational.
Then there exist coprime integers $p, q$ with $q \\neq 0$.
Therefore $p$ and $q$ share a common factor of $2$, contradicting coprimality.
`;
    const report = verifyTutorResponse(proofText);
    expect(report.status).toBe('unverifiable');
    expect(report.checks.length).toBe(0);
    expect(report.limitations).toBeTruthy();
  });

  it('extracts and verifies calculus equations from a tutor response', () => {
    const tutorText = `
To differentiate $x^4 + 5x$, apply the power rule:
$$\\frac{d}{dx}(x^4 + 5x) = 4x^3 + 5$$
`;
    const report = verifyTutorResponse(tutorText);
    expect(report.status).toBe('verified_symbolic');
    expect(report.checks.length).toBe(1);
    expect(report.checks[0].passed).toBe(true);
  });
});
