import { describe, expect, it } from 'vitest';
import type { CurrencyCode, CurrencyReport, PillarScores } from '@/types/forex';
import {
  calculateWeightedScore,
  generatePairDivergences,
  getConfidenceLevel,
  getDirectionalBias,
} from './engine';

function makePillars(
  centralBank: number,
  inflation: number,
  labor: number,
  growth = 0,
  yieldsCot = 0,
): PillarScores {
  return { centralBank, inflation, labor, growth, yieldsCot };
}

function makeReport(
  currency: CurrencyCode,
  totalScore: number,
  pillars: PillarScores = makePillars(0, 0, 0),
): CurrencyReport {
  return {
    currency,
    totalScore,
    previousScore: totalScore,
    scoreDelta: 0,
    pillars,
    bias: getDirectionalBias(totalScore),
    confidence: 'Moderate',
    whySummary: [],
    watchEvent: '',
  };
}

describe('calculateWeightedScore', () => {
  it('applies the exact pillar weights', () => {
    // 10*0.35 + (-10)*0.25 + (-10)*0.20 + (-10)*0.15 + (-10)*0.05 = -3.0
    expect(
      calculateWeightedScore(makePillars(10, -10, -10, -10, -10)),
    ).toBe(-3);
    expect(
      calculateWeightedScore(makePillars(-10, 10, 10, 10, 10)),
    ).toBe(3);
  });

  it('returns 0 for all-zero pillars', () => {
    expect(calculateWeightedScore(makePillars(0, 0, 0, 0, 0))).toBe(0);
  });

  it('rounds to one decimal place', () => {
    // 1*0.35 = 0.35 -> 0.4
    expect(calculateWeightedScore(makePillars(1, 0, 0, 0, 0))).toBeCloseTo(0.4);
  });

  it('clamps to [-10, +10]', () => {
    expect(calculateWeightedScore(makePillars(10, 10, 10, 10, 10))).toBe(10);
    expect(calculateWeightedScore(makePillars(-10, -10, -10, -10, -10))).toBe(
      -10,
    );
  });
});

describe('getDirectionalBias', () => {
  it.each([
    [6, 'Strongly Bullish'],
    [9.5, 'Strongly Bullish'],
    [5.9, 'Bullish'],
    [2, 'Bullish'],
    [1.9, 'Neutral'],
    [0, 'Neutral'],
    [-1.9, 'Neutral'],
    [-2, 'Bearish'],
    [-5.9, 'Bearish'],
    [-6, 'Strongly Bearish'],
    [-10, 'Strongly Bearish'],
  ])('score %s -> %s', (score, expected) => {
    expect(getDirectionalBias(score)).toBe(expected);
  });
});

describe('getConfidenceLevel', () => {
  it('returns High when CB, inflation, and labor share the same sign', () => {
    expect(
      getConfidenceLevel(makePillars(4, 2, 1, -3, 0)),
    ).toBe('High');
    expect(
      getConfidenceLevel(makePillars(-4, -2, -1, 3, 0)),
    ).toBe('High');
  });

  it('returns Low when core pillars strongly conflict', () => {
    expect(getConfidenceLevel(makePillars(8, -6, -5, 0, 0))).toBe('Low');
    expect(getConfidenceLevel(makePillars(-8, 6, 5, 0, 0))).toBe('Low');
  });

  it('returns Moderate for mild conflict or mixed/zero signs', () => {
    expect(getConfidenceLevel(makePillars(3, -1, 2, 0, 0))).toBe('Moderate');
    expect(getConfidenceLevel(makePillars(2, -4, 1, 0, 0))).toBe('Moderate');
    expect(getConfidenceLevel(makePillars(0, 0, 0, 5, -5))).toBe('Moderate');
  });
});

describe('generatePairDivergences', () => {
  const CODES: CurrencyCode[] = [
    'EUR',
    'GBP',
    'AUD',
    'NZD',
    'USD',
    'CAD',
    'CHF',
    'JPY',
  ];

  const reports = CODES.map((c, i) => makeReport(c, i - 3.5));

  it('generates all 28 standard pairs in market convention', () => {
    const divergences = generatePairDivergences(reports);
    expect(divergences).toHaveLength(28);

    for (const d of divergences) {
      const baseIdx = CODES.indexOf(d.base);
      const quoteIdx = CODES.indexOf(d.quote);
      expect(baseIdx).toBeLessThan(quoteIdx);
      expect(d.pair).toBe(`${d.base}/${d.quote}`);
    }

    const pairNames = divergences.map((d) => d.pair);
    expect(pairNames).toContain('EUR/USD');
    expect(pairNames).toContain('USD/JPY');
    expect(pairNames).toContain('GBP/JPY');
    expect(pairNames).toContain('USD/CAD');
    expect(pairNames).toContain('CHF/JPY');
    expect(pairNames).not.toContain('JPY/USD');
    expect(pairNames).not.toContain('USD/EUR');
  });

  it('sorts by highest absolute spread first', () => {
    const divergences = generatePairDivergences(reports);
    for (let i = 1; i < divergences.length; i++) {
      expect(Math.abs(divergences[i - 1].spread)).toBeGreaterThanOrEqual(
        Math.abs(divergences[i].spread),
      );
    }
  });

  it('computes spread as base.totalScore - quote.totalScore', () => {
    const divergences = generatePairDivergences(reports);
    const eurUsd = divergences.find((d) => d.pair === 'EUR/USD');
    const eur = reports.find((r) => r.currency === 'EUR')!;
    const usd = reports.find((r) => r.currency === 'USD')!;
    expect(eurUsd!.spread).toBeCloseTo(eur.totalScore - usd.totalScore);
  });

  it('flags spreads with abs >= 5 and not below', () => {
    const flagged = generatePairDivergences([
      makeReport('EUR', -2),
      makeReport('USD', 4),
    ]);
    // EUR/USD spread = -6 -> flagged
    expect(flagged[0].spread).toBeCloseTo(-6);
    expect(flagged[0].isFlagged).toBe(true);
    expect(flagged[0].bias).toBe('Strongly Bearish');

    const boundary = generatePairDivergences([
      makeReport('EUR', 0),
      makeReport('USD', 5),
    ]);
    // spread = -5 -> flagged (boundary inclusive)
    expect(boundary[0].spread).toBeCloseTo(-5);
    expect(boundary[0].isFlagged).toBe(true);

    const unflagged = generatePairDivergences([
      makeReport('EUR', 0),
      makeReport('USD', 4.9),
    ]);
    expect(unflagged[0].spread).toBeCloseTo(-4.9);
    expect(unflagged[0].isFlagged).toBe(false);
  });

  it('skips pairs when a currency report is missing', () => {
    const partial = generatePairDivergences([
      makeReport('EUR', 2),
      makeReport('USD', 1),
    ]);
    expect(partial).toHaveLength(1);
    expect(partial[0].pair).toBe('EUR/USD');
  });
});
