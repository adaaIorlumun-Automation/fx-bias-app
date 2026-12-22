import { describe, expect, it } from 'vitest';
import type {
  CurrencyCode,
  CurrencyReport,
  PairDivergence,
  PillarScores,
} from '@/types/forex';
import { formatDailyBrief, formatWeeklyBrief } from './formatters';

function pillars(): PillarScores {
  return { centralBank: 0, inflation: 0, labor: 0, growth: 0, yieldsCot: 0 };
}

function report(
  currency: CurrencyCode,
  totalScore: number,
  scoreDelta: number,
  overrides: Partial<CurrencyReport> = {},
): CurrencyReport {
  return {
    currency,
    totalScore,
    previousScore: totalScore - scoreDelta,
    scoreDelta,
    pillars: pillars(),
    bias: 'Neutral',
    confidence: 'Moderate',
    whySummary: [`${currency} reason one.`, `${currency} reason two.`],
    watchEvent: `${currency} watch event.`,
    ...overrides,
  };
}

function pair(
  pairName: string,
  base: CurrencyCode,
  quote: CurrencyCode,
  spread: number,
): PairDivergence {
  return {
    pair: pairName,
    base,
    quote,
    spread,
    bias: spread >= 0 ? 'Bullish' : 'Bearish',
    confidence: 'High',
    isFlagged: Math.abs(spread) >= 5,
    rationale: `${pairName} rationale.`,
  };
}

const REPORTS: CurrencyReport[] = [
  report('USD', 5, 0.7, { bias: 'Bullish' }),
  report('JPY', 2, -0.3, { bias: 'Bullish' }),
  report('EUR', -3, 0, { bias: 'Bearish' }),
];

const PAIRS: PairDivergence[] = [
  pair('EUR/USD', 'EUR', 'USD', -8),
  pair('USD/JPY', 'USD', 'JPY', 3),
  pair('EUR/JPY', 'EUR', 'JPY', -5),
];

describe('formatWeeklyBrief', () => {
  it('includes header, full ranking, top flagged pairs, and watch events', () => {
    const out = formatWeeklyBrief(REPORTS, PAIRS);

    expect(out).toContain('Weekly FX Fundamental Brief');
    // ranking strongest to weakest: USD, JPY, EUR
    const usdIdx = out.indexOf('USD');
    const jpyIdx = out.indexOf('JPY');
    const eurIdx = out.indexOf('EUR');
    expect(usdIdx).toBeLessThan(jpyIdx);
    expect(jpyIdx).toBeLessThan(eurIdx);
    expect(out).toContain('+5.0');
    expect(out).toContain('7d +0.7');

    // top 3 flagged pairs only: EUR/USD (-8) and EUR/JPY (-5); USD/JPY not flagged
    expect(out).toContain('EUR/USD');
    expect(out).toContain('EUR/JPY');
    expect(out).not.toContain('USD/JPY  spread');

    expect(out).toContain('Watch Events This Week');
    expect(out).toContain('USD watch event.');
  });

  it('handles zero flagged pairs', () => {
    const out = formatWeeklyBrief(REPORTS, [pair('USD/JPY', 'USD', 'JPY', 1)]);
    expect(out).toContain('None — no pair spreads');
  });
});

describe('formatDailyBrief', () => {
  it('lists only currencies with non-zero scoreDelta', () => {
    const out = formatDailyBrief(REPORTS, PAIRS);

    expect(out).toContain('Daily FX Bias Update');
    expect(out).toContain('USD:');
    expect(out).toContain('JPY:');
    // EUR has scoreDelta 0 -> excluded from movers, and its why-summary absent
    expect(out).not.toContain('EUR reason one.');
    expect(out).toContain('+4.3 → +5.0'); // previousScore -> totalScore
    expect(out).toContain('USD reason one.');
  });

  it('lists flagged pairs affected by movers', () => {
    const out = formatDailyBrief(REPORTS, PAIRS);
    // movers: USD, JPY. Flagged pairs touching them: EUR/USD and EUR/JPY
    expect(out).toContain('Flagged Pairs Affected');
    expect(out).toContain('EUR/USD');
    expect(out).toContain('EUR/JPY');
    expect(out).not.toContain('USD/JPY  spread');
  });

  it('outputs the no-changes message when nothing moved', () => {
    const staticReports = [
      report('USD', 5, 0),
      report('EUR', -3, 0),
    ];
    const out = formatDailyBrief(staticReports, PAIRS);
    expect(out).toContain('No fundamental shifts in the last 24h');
    expect(out).not.toContain('Score Changes:');
  });
});
