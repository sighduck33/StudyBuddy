import nerdamer from 'nerdamer';
import { create, all } from 'mathjs';
import type { VerificationCheck, VerificationReport } from '../src/types/tutor';

const math = create(all, {});

export interface VerifyRequest {
  operation:
    | 'auto'
    | 'evaluate'
    | 'equivalence'
    | 'derivative'
    | 'integral'
    | 'solve_check';
  expression: string;
  expected?: string;
  variable?: string;
  responseText?: string;
}

const TEST_POINTS = [-2.3, -1.1, 0.7, 1.5, 2.9];

function normalizeMathInput(raw: string): string {
  return raw
    .replace(/\$\$/g, '')
    .replace(/\$/g, '')
    .replace(/\\left|\\right/g, '')
    .replace(/\\cdot|\\times/g, '*')
    .replace(/\\div/g, '/')
    .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))')
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)')
    .replace(/\\pi/g, 'pi')
    .replace(/\\theta/g, 'theta')
    .replace(/\\ln/g, 'log')
    .replace(/\\log/g, 'log10')
    .replace(/\\sin/g, 'sin')
    .replace(/\\cos/g, 'cos')
    .replace(/\\tan/g, 'tan')
    .replace(/\\sec/g, 'sec')
    .replace(/\\csc/g, 'csc')
    .replace(/\\cot/g, 'cot')
    .replace(/\\exp/g, 'exp')
    .replace(/\{([^{}]+)\}/g, '($1)')
    .replace(/−/g, '-')
    .trim();
}

function numericApproximatelyEqual(a: unknown, b: unknown, tol = 1e-6): boolean {
  if (typeof a === 'number' && typeof b === 'number') {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
    return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
  }
  try {
    const diff = math.subtract(a as math.MathType, b as math.MathType);
    const absVal = Number(math.abs(diff as math.MathType));
    return Number.isFinite(absVal) && absVal <= tol;
  } catch {
    return false;
  }
}

export function checkEquivalence(
  lhsRaw: string,
  rhsRaw: string,
  variable = 'x'
): VerificationCheck {
  const lhs = normalizeMathInput(lhsRaw);
  const rhs = normalizeMathInput(rhsRaw);

  if (!lhs || !rhs) {
    return {
      label: 'Equivalence Check',
      expression: `${lhsRaw} = ${rhsRaw}`,
      passed: false,
      method: 'symbolic',
      details: 'Both left-hand and right-hand expressions are required.',
    };
  }

  // 1. Symbolic check via Nerdamer
  try {
    const diff = nerdamer(`(${lhs}) - (${rhs})`).expand().toString();
    if (diff === '0') {
      return {
        label: 'Symbolic Equivalence',
        expression: `${lhs} = ${rhs}`,
        expected: rhs,
        computed: lhs,
        passed: true,
        method: 'symbolic',
        details: `Nerdamer simplified (${lhs}) - (${rhs}) to 0.`,
      };
    }
  } catch {
    // Fall through to numeric verification
  }

  // 2. Numeric sampling check via Math.js
  try {
    let validSamples = 0;
    let mismatches = 0;
    for (const pt of TEST_POINTS) {
      const scope: Record<string, number> = { [variable]: pt };
      const valL = math.evaluate(lhs, scope);
      const valR = math.evaluate(rhs, scope);
      if (
        typeof valL === 'number' &&
        typeof valR === 'number' &&
        Number.isFinite(valL) &&
        Number.isFinite(valR)
      ) {
        validSamples++;
        if (!numericApproximatelyEqual(valL, valR)) {
          mismatches++;
        }
      }
    }

    if (validSamples >= 2) {
      const passed = mismatches === 0;
      return {
        label: 'Numeric Equivalence Check',
        expression: `${lhs} = ${rhs}`,
        passed,
        method: 'numeric',
        details: passed
          ? `Matched at ${validSamples}/${validSamples} sample points for ${variable}.`
          : `Discrepancy detected at ${mismatches}/${validSamples} sample points for ${variable}.`,
      };
    }

    // Try constant evaluation without variable
    const constL = math.evaluate(lhs);
    const constR = math.evaluate(rhs);
    const passed = numericApproximatelyEqual(constL, constR);
    return {
      label: 'Numeric Evaluation Check',
      expression: `${lhs} = ${rhs}`,
      expected: String(constR),
      computed: String(constL),
      passed,
      method: 'numeric',
      details: passed
        ? `Both sides evaluate to ${String(constL)}.`
        : `LHS evaluates to ${String(constL)}, while RHS evaluates to ${String(constR)}.`,
    };
  } catch (err) {
    return {
      label: 'Equivalence Check',
      expression: `${lhs} = ${rhs}`,
      passed: false,
      method: 'numeric',
      details: `Could not evaluate expressions: ${err instanceof Error ? err.message : 'syntax unsupported'}.`,
    };
  }
}

export function checkDerivative(
  originalRaw: string,
  claimedDerivativeRaw: string,
  variable = 'x'
): VerificationCheck {
  const original = normalizeMathInput(originalRaw);
  const claimed = normalizeMathInput(claimedDerivativeRaw);

  try {
    const computedDeriv = nerdamer(`diff(${original}, ${variable})`).toString();
    const diff = nerdamer(`(${computedDeriv}) - (${claimed})`).expand().toString();
    if (diff === '0') {
      return {
        label: `Derivative wrt ${variable}`,
        expression: `d/d${variable}(${original})`,
        expected: claimed,
        computed: computedDeriv,
        passed: true,
        method: 'symbolic',
        details: `Nerdamer confirmed d/d${variable}(${original}) = ${computedDeriv}.`,
      };
    }

    // Fallback numeric check on derivative vs claimed
    const eqCheck = checkEquivalence(computedDeriv, claimed, variable);
    return {
      label: `Derivative wrt ${variable}`,
      expression: `d/d${variable}(${original})`,
      expected: claimed,
      computed: computedDeriv,
      passed: eqCheck.passed,
      method: eqCheck.method,
      details: eqCheck.passed
        ? `Computed derivative ${computedDeriv} matches ${claimed} numerically.`
        : `Computed derivative is ${computedDeriv}, which differs from ${claimed}.`,
    };
  } catch (err) {
    return {
      label: `Derivative wrt ${variable}`,
      expression: `d/d${variable}(${original})`,
      passed: false,
      method: 'symbolic',
      details: `Symbolic differentiation failed: ${err instanceof Error ? err.message : 'unsupported expression'}.`,
    };
  }
}

export function checkAntiderivative(
  integrandRaw: string,
  claimedAntiderivativeRaw: string,
  variable = 'x'
): VerificationCheck {
  const integrand = normalizeMathInput(integrandRaw);
  const claimed = normalizeMathInput(claimedAntiderivativeRaw).replace(/\+\s*C\b/gi, '').trim();

  try {
    const derivOfClaimed = nerdamer(`diff(${claimed}, ${variable})`).toString();
    const eqCheck = checkEquivalence(derivOfClaimed, integrand, variable);
    return {
      label: `Antiderivative Verification (d/d${variable})`,
      expression: `∫(${integrand}) d${variable}`,
      expected: integrand,
      computed: derivOfClaimed,
      passed: eqCheck.passed,
      method: eqCheck.method,
      details: eqCheck.passed
        ? `Differentiating ${claimed} gives ${derivOfClaimed}, matching integrand ${integrand}.`
        : `Differentiating ${claimed} yields ${derivOfClaimed}, which does not match integrand ${integrand}.`,
    };
  } catch (err) {
    return {
      label: 'Antiderivative Verification',
      expression: `∫(${integrand}) d${variable}`,
      passed: false,
      method: 'symbolic',
      details: `Could not verify antiderivative: ${err instanceof Error ? err.message : 'unsupported expression'}.`,
    };
  }
}

export function evaluateExpression(rawExpr: string): VerificationCheck {
  const expr = normalizeMathInput(rawExpr);
  try {
    let symbolicResult: string | undefined;
    try {
      symbolicResult = nerdamer(expr).expand().toString();
    } catch {
      symbolicResult = undefined;
    }

    let numericResult: string | undefined;
    try {
      const evaluated = math.evaluate(expr);
      numericResult = math.format(evaluated, { precision: 10 });
    } catch {
      numericResult = undefined;
    }

    if (numericResult !== undefined || symbolicResult !== undefined) {
      const computed = numericResult ?? symbolicResult ?? '';
      return {
        label: 'Computational Evaluation',
        expression: expr,
        computed,
        passed: true,
        method: numericResult !== undefined ? 'numeric' : 'symbolic',
        details: symbolicResult && numericResult && symbolicResult !== numericResult
          ? `Symbolic: ${symbolicResult} · Numeric: ${numericResult}`
          : `Evaluated to ${computed}.`,
      };
    }

    return {
      label: 'Computational Evaluation',
      expression: expr,
      passed: false,
      method: 'numeric',
      details: 'Expression contains unbound variables or unsupported notation.',
    };
  } catch (err) {
    return {
      label: 'Computational Evaluation',
      expression: expr,
      passed: false,
      method: 'numeric',
      details: err instanceof Error ? err.message : 'Unable to evaluate expression.',
    };
  }
}

/**
 * Extracts explicit mathematical equations/identities from a markdown/LaTeX tutor response
 * and runs independent symbolic/numeric verification where computationally tractable.
 */
export function verifyTutorResponse(responseText: string): VerificationReport {
  const checks: VerificationCheck[] = [];

  // Extract display equations $$...$$ and inline $...$
  const blockMatches = [...responseText.matchAll(/\$\$([\s\S]+?)\$\$/g)].map((m) => m[1].trim());
  const inlineMatches = [...responseText.matchAll(/(?<!\$)\$([^$\n]+?)\$(?!\$)/g)].map((m) =>
    m[1].trim()
  );

  const candidateEquations = [...blockMatches, ...inlineMatches]
    .filter((eq) => eq.includes('='))
    .slice(-6); // focus on final derivation / result equations

  for (const eq of candidateEquations) {
    // Skip definitions or inequalities or set notation that aren't simple algebraic equalities
    if (
      eq.includes('\\in') ||
      eq.includes('\\forall') ||
      eq.includes('\\exists') ||
      eq.includes('\\subset') ||
      eq.includes('\\implies') ||
      eq.includes('\\iff') ||
      eq.includes('\\approx')
    ) {
      continue;
    }

    // Check derivative pattern: \frac{d}{dx}(f) = g
    const derivMatch = eq.match(
      /^\\frac\{d\}\{d([a-zA-Z])\}\s*(?:\((.+)\)|\[(.+)\]|(.+?))\s*=\s*(.+)$/
    );
    if (derivMatch) {
      const variable = derivMatch[1];
      const inner = derivMatch[2] || derivMatch[3] || derivMatch[4] || '';
      const rhs = derivMatch[5];
      if (inner && rhs) {
        checks.push(checkDerivative(inner, rhs, variable));
        continue;
      }
    }

    // Check indefinite integral pattern: \int f dx = F + C
    const intMatch = eq.match(/^\\int\s+(.+?)\s*d([a-zA-Z])\s*=\s*(.+)$/);
    if (intMatch) {
      const integrand = intMatch[1];
      const variable = intMatch[2];
      const rhs = intMatch[3];
      if (integrand && rhs) {
        checks.push(checkAntiderivative(integrand, rhs, variable));
        continue;
      }
    }

    // Standard equality LHS = RHS (avoid multi-equals chains by checking last two parts)
    const parts = eq.split('=').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const lhs = parts[parts.length - 2];
      const rhs = parts[parts.length - 1];
      // Skip single-variable assignments like "x = 2" unless checking a numeric expression
      const isTrivialSingleVar = /^[a-zA-Z]$/.test(lhs) && /^[a-zA-Z0-9.\-+*/^()\s]+$/.test(rhs);
      if (isTrivialSingleVar) {
        continue;
      }

      // Only attempt when expressions look algebraic/numeric (no prose words > 4 chars except math funcs)
      const looksSymbolic =
        !/\\text\{|\\quad|\\qquad/.test(lhs) && !/\\text\{|\\quad|\\qquad/.test(rhs);
      if (looksSymbolic) {
        const result = checkEquivalence(lhs, rhs, 'x');
        // Keep checks that actually evaluated symbolically or numerically (not syntax errors on proofs)
        if (
          !result.details.startsWith('Could not evaluate expressions:') &&
          !result.details.includes('syntax unsupported')
        ) {
          checks.push(result);
        }
      }
    }
  }

  if (checks.length === 0) {
    return {
      status: 'unverifiable',
      summary: 'No standalone symbolic or numeric identities were extracted for automated checking.',
      checks: [],
      limitations:
        'Formal proofs, multi-step word-problem modeling, or advanced notation outside Nerdamer/Math.js cannot be automatically verified here. You can still test specific equations in the Verification Workbench.',
      checkedAt: Date.now(),
    };
  }

  const allPassed = checks.every((c) => c.passed);
  const anySymbolic = checks.some((c) => c.passed && c.method === 'symbolic');

  if (!allPassed) {
    return {
      status: 'discrepancy',
      summary: 'One or more checked mathematical equalities did not verify computationally.',
      checks,
      limitations:
        'Review the flagged step carefully. Discrepancies can indicate an algebraic error or notation that requires manual context (e.g., implicit domain assumptions or multi-variable bindings).',
      checkedAt: Date.now(),
    };
  }

  return {
    status: anySymbolic ? 'verified_symbolic' : 'verified_numeric',
    summary: anySymbolic
      ? `Independently checked ${checks.length} mathematical step${checks.length > 1 ? 's' : ''} with Nerdamer & Math.js.`
      : `Numerically checked ${checks.length} mathematical step${checks.length > 1 ? 's' : ''} across domain sample points.`,
    checks,
    checkedAt: Date.now(),
  };
}

export function runExplicitVerification(req: VerifyRequest): VerificationReport {
  if (req.operation === 'auto' && req.responseText) {
    return verifyTutorResponse(req.responseText);
  }

  const variable = req.variable?.trim() || 'x';
  let check: VerificationCheck;

  switch (req.operation) {
    case 'equivalence':
      check = checkEquivalence(req.expression, req.expected ?? '', variable);
      break;
    case 'derivative':
      check = checkDerivative(req.expression, req.expected ?? '', variable);
      break;
    case 'integral':
      check = checkAntiderivative(req.expression, req.expected ?? '', variable);
      break;
    case 'evaluate':
    default: {
      if (req.expression.includes('=') && !req.expected) {
        const [lhs, ...rest] = req.expression.split('=');
        check = checkEquivalence(lhs, rest.join('='), variable);
      } else {
        check = evaluateExpression(req.expression);
      }
      break;
    }
  }

  return {
    status: check.passed
      ? check.method === 'symbolic'
        ? 'verified_symbolic'
        : 'verified_numeric'
      : 'discrepancy',
    summary: check.details,
    checks: [check],
    checkedAt: Date.now(),
  };
}
